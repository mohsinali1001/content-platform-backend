const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config({ quiet: true });

process.env.MONGODB_URI = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017';
process.env.MONGODB_DB = 'content_publishing_platform_test'; // dropped before and after
process.env.JWT_SECRET = 'test-only-secret-test-only-secret-123';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Subscription = require('../src/models/Subscription');

let server;
let base;
let admin;
let reader;
let readerId;
let premium;
let free;
const secret = 'SECRET-TAIL-ONLY-FOR-PREMIUM';
const body = `# Intro\n\nThe opening paragraph.\n\n${'A longer middle paragraph. '.repeat(40)}\n\n${secret}`;
const draft = (extra) => ({ title: 'Hello World', description: 'About testing', content: body, category: 'Tech', tags: ['a'], ...extra });

async function api(method, path, { token, data, headers } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: data && JSON.stringify(data),
  });
  return { status: res.status, headers: res.headers, ...(await res.json()) };
}

before(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
  await User.create({ name: 'Admin', email: 'admin@test.dev', role: 'admin', passwordHash: await bcrypt.hash('admin-pass-123', 4) });
  admin = (await api('POST', '/auth/login', { data: { email: 'admin@test.dev', password: 'admin-pass-123' } })).data.token;
});

after(async () => {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('registration always creates a reader and hides the hash', async () => {
  const res = await api('POST', '/auth/register', { data: { name: 'R', email: 'R@Test.dev', password: 'reader-pass-123', role: 'admin' } });
  assert.equal(res.status, 201);
  assert.equal(res.data.user.role, 'reader');
  assert.equal(res.data.user.email, 'r@test.dev');
  assert.ok(!JSON.stringify(res).includes('passwordHash'));
  reader = res.data.token;
  readerId = res.data.user.id;
});

test('duplicate email and invalid input are rejected', async () => {
  assert.equal((await api('POST', '/auth/register', { data: { name: 'R', email: 'r@test.dev', password: 'reader-pass-123' } })).status, 409);
  assert.equal((await api('POST', '/auth/register', { data: { email: 'bad', password: '1' } })).status, 400);
});

test('login accepts valid and rejects invalid credentials', async () => {
  assert.equal((await api('POST', '/auth/login', { data: { email: 'r@test.dev', password: 'reader-pass-123' } })).status, 200);
  assert.equal((await api('POST', '/auth/login', { data: { email: 'r@test.dev', password: 'wrong-pass' } })).status, 401);
  assert.equal((await api('POST', '/auth/login', { data: { email: { $ne: null }, password: 'x' } })).status, 401);
});

test('invalid, expired and missing tokens are rejected', async () => {
  const expired = jwt.sign({ sub: readerId, exp: 1 }, process.env.JWT_SECRET);
  for (const token of ['garbage', expired, undefined]) {
    assert.equal((await api('GET', '/auth/me', { token })).status, 401);
  }
  assert.equal((await api('GET', '/auth/me', { token: reader })).status, 200);
});

test('readers and visitors cannot use admin endpoints', async () => {
  const id = new mongoose.Types.ObjectId();
  const routes = [['GET', ''], ['POST', ''], ['GET', `/${id}`], ['PUT', `/${id}`], ['DELETE', `/${id}`], ['PATCH', `/${id}/status`]];
  for (const [method, path] of routes) {
    assert.equal((await api(method, `/admin/articles${path}`, { token: reader })).status, 403);
    assert.equal((await api(method, `/admin/articles${path}`)).status, 401);
  }
});

test('admin creates, edits, publishes and unpublishes; drafts stay private', async () => {
  const created = await api('POST', '/admin/articles', { token: admin, data: draft({ accessLevel: 'premium' }) });
  assert.equal(created.status, 201);
  premium = created.data.article;
  assert.equal(premium.slug, 'hello-world');
  assert.equal((await api('GET', `/articles/${premium.slug}`)).status, 404);
  assert.equal((await api('GET', '/articles')).data.pagination.total, 0);

  const edited = await api('PUT', `/admin/articles/${premium._id}`, { token: admin, data: draft({ accessLevel: 'premium', title: 'Edited title' }) });
  assert.equal(edited.data.article.title, 'Edited title');
  assert.equal(edited.data.article.slug, 'hello-world');

  const setStatus = (status) => api('PATCH', `/admin/articles/${premium._id}/status`, { token: admin, data: { status } });
  await setStatus('published');
  assert.equal((await api('GET', `/articles/${premium.slug}`)).status, 200);
  await setStatus('draft');
  assert.equal((await api('GET', `/articles/${premium.slug}`)).status, 404);
  await setStatus('published');
});

test('article validation and unique slugs', async () => {
  assert.equal((await api('POST', '/admin/articles', { token: admin, data: { title: 'x' } })).status, 400);
  const res = await api('POST', '/admin/articles', { token: admin, data: draft({ status: 'published', category: 'Life' }) });
  free = res.data.article;
  assert.equal(free.slug, 'hello-world-2');
});

test('search, category filter, pagination and no bodies in lists', async () => {
  const all = await api('GET', '/articles?limit=1');
  assert.equal(all.data.pagination.totalPages, 2);
  assert.ok(!JSON.stringify(all).includes(secret));
  assert.equal((await api('GET', '/articles?search=edited')).data.items.length, 1);
  assert.equal((await api('GET', '/articles?search=.*')).data.items.length, 0);
  assert.equal((await api('GET', '/articles?category=Life')).data.items.length, 1);
  assert.deepEqual((await api('GET', '/articles/categories')).data.categories, ['Life', 'Tech']);
});

test('free article is complete for visitors and free readers', async () => {
  for (const token of [undefined, reader]) {
    const res = await api('GET', `/articles/${free.slug}`, { token });
    assert.equal(res.data.article.locked, false);
    assert.ok(res.data.article.content.includes(secret));
  }
});

test('premium body never reaches visitors or free readers', async () => {
  for (const token of [undefined, reader]) {
    const res = await api('GET', `/articles/${premium.slug}`, { token });
    assert.equal(res.data.article.locked, true);
    assert.ok(res.data.article.content.length <= body.length / 3);
    assert.ok(!JSON.stringify(res).includes(secret));
  }
  const asAdmin = await api('GET', `/articles/${premium.slug}`, { token: admin });
  assert.ok(asAdmin.data.article.content.includes(secret));
});

test('upgrade unlocks premium', async () => {
  assert.equal((await api('GET', '/subscription/me', { token: reader })).data.subscription.plan, 'free');
  const res = await api('POST', '/subscription/upgrade', { token: reader });
  assert.equal(res.data.subscription.isPremiumActive, true);
  assert.equal(res.data.subscription.simulated, true);
  assert.equal((await api('POST', '/subscription/upgrade', { token: reader })).status, 409);
  assert.ok((await api('GET', `/articles/${premium.slug}`, { token: reader })).data.article.content.includes(secret));
});

test('cancelled and expired subscriptions lose access', async () => {
  for (const change of [{ status: 'cancelled' }, { status: 'active', endDate: new Date(Date.now() - 1000) }]) {
    await Subscription.updateOne({ user: readerId }, change);
    const res = await api('GET', `/articles/${premium.slug}`, { token: reader });
    assert.equal(res.data.article.locked, true);
    assert.ok(!JSON.stringify(res).includes(secret));
  }
  assert.equal((await api('GET', '/subscription/me', { token: reader })).data.subscription.status, 'expired');
});

test('delete removes an article; bad ids and JSON are handled', async () => {
  assert.equal((await api('DELETE', `/admin/articles/${free._id}`, { token: admin })).status, 200);
  assert.equal((await api('GET', `/articles/${free.slug}`)).status, 404);
  assert.equal((await api('GET', '/admin/articles/nonsense', { token: admin })).status, 404);
  const bad = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(bad.status, 400);
});

test('CORS allows only the configured origin', async () => {
  const good = await api('GET', '/articles', { headers: { Origin: 'http://localhost:5173' } });
  const evil = await api('GET', '/articles', { headers: { Origin: 'http://evil.test' } });
  assert.equal(good.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
});

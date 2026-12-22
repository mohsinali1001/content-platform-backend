const mongoose = require('mongoose');
const Article = require('../models/Article');
const { paginate } = require('./articles');
const { ApiError, send, assertValid, text } = require('../utils/http');

const STATUSES = ['draft', 'published'];

function readArticle(body = {}) {
  const data = {
    title: text(body.title),
    description: text(body.description),
    content: typeof body.content === 'string' ? body.content : '',
    category: text(body.category),
    coverImage: text(body.coverImage),
    accessLevel: body.accessLevel ?? 'free',
    status: body.status ?? 'draft',
    tags: body.tags ?? [],
  };
  const errors = {};
  const limits = { title: 150, description: 300, content: 200000, category: 40 };
  for (const [field, max] of Object.entries(limits)) {
    if (!data[field].trim()) errors[field] = 'This field is required';
    else if (data[field].length > max) errors[field] = `Use at most ${max} characters`;
  }
  if (data.coverImage && !/^https?:\/\/\S+$/i.test(data.coverImage)) {
    errors.coverImage = 'Use an http or https URL';
  }
  if (!['free', 'premium'].includes(data.accessLevel)) errors.accessLevel = 'Choose free or premium';
  if (!STATUSES.includes(data.status)) errors.status = 'Choose draft or published';
  if (!Array.isArray(data.tags) || data.tags.some((tag) => typeof tag !== 'string' || tag.trim().length > 30)) {
    errors.tags = 'Tags must be a list of words up to 30 characters each';
  } else {
    data.tags = [...new Set(data.tags.map((tag) => tag.trim()).filter(Boolean))];
    if (data.tags.length > 10) errors.tags = 'Use at most 10 tags';
  }
  assertValid(errors);
  return data;
}

async function uniqueSlug(title) {
  const base =
    title.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'article';
  let slug = base;
  // "categories" is a route under /api/articles.
  for (let n = 2; slug === 'categories' || (await Article.exists({ slug })); n += 1) slug = `${base}-${n}`;
  return slug;
}

async function findArticle(id) {
  const article = mongoose.isValidObjectId(id) && (await Article.findById(id));
  if (!article) throw new ApiError(404, 'Article not found');
  return article;
}

async function list(req, res) {
  send(res, await paginate({}, req.query));
}

async function get(req, res) {
  send(res, { article: await findArticle(req.params.id) });
}

async function create(req, res) {
  const data = readArticle(req.body);
  const article = await Article.create({ ...data, slug: await uniqueSlug(data.title), author: req.user._id });
  send(res, { article }, 'Article created', 201);
}

async function update(req, res) {
  const article = await findArticle(req.params.id);
  article.set(readArticle(req.body)); // slug stays the same so links keep working
  await article.save();
  send(res, { article }, 'Article saved');
}

async function setStatus(req, res) {
  const status = req.body?.status;
  if (!STATUSES.includes(status)) assertValid({ status: 'Choose draft or published' });
  const article = await findArticle(req.params.id);
  article.status = status;
  await article.save();
  send(res, { article }, status === 'published' ? 'Article published' : 'Article unpublished');
}

async function remove(req, res) {
  const article = await findArticle(req.params.id);
  await article.deleteOne();
  send(res, null, 'Article deleted');
}

module.exports = { list, get, create, update, setStatus, remove };

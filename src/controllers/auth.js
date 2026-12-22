const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { getSubscription } = require('../services/access');
const { ApiError, send, assertValid, text } = require('../utils/http');

const session = (user) => ({
  token: jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn }),
  user: user.toPublic(),
});

async function register(req, res) {
  const body = req.body || {};
  const name = text(body.name);
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const errors = {};
  if (!name || name.length > 80) errors.name = 'Enter a name of up to 80 characters';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address';
  // bcrypt ignores everything after 72 bytes.
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    errors.password = 'Use 8 to 72 characters';
  }
  assertValid(errors);
  if (await User.exists({ email })) throw new ApiError(409, 'That email is already registered');

  // role is deliberately not read from the request.
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: 'reader' });
  await getSubscription(user._id);
  send(res, session(user), 'Account created', 201);
}

async function login(req, res) {
  const email = text(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = email && (await User.findOne({ email }).select('+passwordHash'));
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Incorrect email or password');
  }
  send(res, session(user), 'Logged in');
}

const me = (req, res) => send(res, { user: req.user.toPublic() });

module.exports = { register, login, me };

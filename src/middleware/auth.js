const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { ApiError } = require('../utils/http');

async function userFromHeader(header) {
  const [scheme, token] = header.split(' ');
  let payload;
  try {
    if (scheme !== 'Bearer') throw new Error('Bad scheme');
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
  // Loaded from the database so the role is never taken from the client.
  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'Invalid or expired token');
  return user;
}

async function requireAuth(req, res, next) {
  if (!req.headers.authorization) throw new ApiError(401, 'Authentication required');
  req.user = await userFromHeader(req.headers.authorization);
  next();
}

async function optionalAuth(req, res, next) {
  if (req.headers.authorization) req.user = await userFromHeader(req.headers.authorization);
  next();
}

const requireRole = (role) => (req, res, next) => {
  if (req.user.role !== role) throw new ApiError(403, `This action requires the ${role} role`);
  next();
};

module.exports = { requireAuth, optionalAuth, requireRole };

const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: (origin, done) => done(null, !origin || env.clientOrigins.includes(origin)) }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store'); // responses differ per reader
  next();
});
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;

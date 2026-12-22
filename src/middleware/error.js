const { ApiError } = require('../utils/http');

function notFound(req, res, next) {
  next(new ApiError(404, 'Route not found'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  let { status, message, errors } = error;
  if (error.code === 11000) {
    status = 409;
    message = 'A record with that value already exists';
    errors = undefined;
  } else if (error.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    errors = Object.fromEntries(Object.entries(error.errors).map(([key, e]) => [key, e.message]));
  } else if (error.type === 'entity.parse.failed') {
    message = 'Request body is not valid JSON';
  }
  status = status || 500;
  if (status >= 500) {
    console.error(error);
    message = 'Something went wrong on the server';
    errors = undefined;
  }
  res.status(status).json({ success: false, message, errors });
}

module.exports = { notFound, errorHandler };

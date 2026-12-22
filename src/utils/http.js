class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const send = (res, data, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, data, message });

// Throws a 400 listing every failed field.
function assertValid(errors) {
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);
}

const text = (value) => (typeof value === 'string' ? value.trim() : '');

module.exports = { ApiError, send, assertValid, text };

// Getters, so values are read after dotenv (or a test) has set them.
const env = {
  get port() { return Number(process.env.PORT) || 5000; },
  get mongoUri() { return process.env.MONGODB_URI; },
  get mongoDb() { return process.env.MONGODB_DB || 'content_publishing_platform'; },
  get jwtSecret() { return process.env.JWT_SECRET; },
  get jwtExpiresIn() { return process.env.JWT_EXPIRES_IN || '1d'; },
  get clientOrigins() {
    return (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
  },
  get premiumDays() { return Number(process.env.PREMIUM_DURATION_DAYS) || 30; },
  validate() {
    if (!env.mongoUri) throw new Error('MONGODB_URI is not set');
    if (!env.jwtSecret || env.jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters');
    }
  },
};

module.exports = env;

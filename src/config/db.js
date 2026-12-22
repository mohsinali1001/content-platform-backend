const dns = require('node:dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const mongoose = require('mongoose');
const env = require('./env');

module.exports = async function connectDB() {
  await mongoose.connect(env.mongoUri, { dbName: env.mongoDb, serverSelectionTimeoutMS: 10000 });
  // Make sure unique indexes exist before requests arrive.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  console.log(`MongoDB connected (database: ${env.mongoDb})`);
};
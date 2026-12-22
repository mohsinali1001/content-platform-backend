// Creates the first admin from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');

async function seed() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!env.mongoUri) throw new Error('MONGODB_URI is not set');
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD');
  }
  if (ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD) > 72 || ADMIN_PASSWORD === 'choose-a-strong-password') {
    throw new Error('ADMIN_PASSWORD must be your own password of 8 to 72 characters');
  }
  await connectDB();
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing?.role === 'admin') return console.log('Admin already exists. Nothing changed.');
  if (existing) throw new Error('That email belongs to a reader account. Use a different email.');
  await User.create({ name: ADMIN_NAME, email, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: 'admin' });
  console.log(`Admin created: ${email}`);
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());

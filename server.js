require('dotenv').config({ quiet: true });
const env = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');

async function start() {
  try {
    env.validate();
    await connectDB();
    app.listen(env.port, (error) => {
      if (error) throw error;
      console.log(`API listening on http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error('Startup failed:', error.message);
    process.exit(1);
  }
}

start();

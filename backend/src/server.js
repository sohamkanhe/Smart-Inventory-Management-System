const app = require('./app');
const env = require('./config/env');
const { checkDatabaseConnection } = require('./config/db');

async function start() {
  try {
    await checkDatabaseConnection();
    console.log('MySQL connection established.');
  } catch (err) {
    console.error('Warning: Could not connect to MySQL at startup:', err.message);
  }

  app.listen(env.port, () => {
    console.log(`SmartStock API listening on http://localhost:${env.port}`);
    console.log(`Swagger docs available at http://localhost:${env.port}/api/docs`);
  });
}

start();

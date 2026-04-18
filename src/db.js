const { Pool } = require("pg");

// PostgreSQL connection pool
// Configure using DATABASE_URL or individual PG* environment variables
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // If not using DATABASE_URL, pg will use these env vars:
  // PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false
});

// Test connection on startup
pool.query('SELECT NOW()')
  .then(() => console.log('PostgreSQL connected'))
  .catch(err => console.error('PostgreSQL connection error:', err.message));

// Helper function to run a single query
async function query(text, params) {
  const result = await pool.query(text, params);
  return result;
}

// Helper to get a single row
async function queryOne(text, params) {
  const result = await pool.query(text, params);
  return result.rows[0] || null;
}

// Helper to get all rows
async function queryAll(text, params) {
  const result = await pool.query(text, params);
  return result.rows;
}

// Helper for INSERT/UPDATE/DELETE that returns affected row count
async function execute(text, params) {
  const result = await pool.query(text, params);
  return result.rowCount;
}

// Transaction helper
async function transaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Export pool and helper functions
module.exports = {
  pool,
  query,
  queryOne,
  queryAll,
  execute,
  transaction
};

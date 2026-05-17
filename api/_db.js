const { neon } = require('@neondatabase/serverless');

const sql = neon(process.env.DATABASE_URL);

async function initDB() {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS progress (
      user_id INTEGER PRIMARY KEY REFERENCES users(id),
      tests_taken INTEGER DEFAULT 0,
      highest_score INTEGER DEFAULT 0,
      last_score INTEGER,
      last_test TEXT,
      last_date TEXT,
      bookmarks INTEGER DEFAULT 0
    )
  `;
}

function formatProgress(row) {
  if (!row) return {
    testsTaken: 0,
    highestScore: 0,
    lastScore: null,
    lastTest: null,
    lastDate: null,
    bookmarks: 0
  };
  return {
    testsTaken: row.tests_taken || 0,
    highestScore: row.highest_score || 0,
    lastScore: row.last_score !== undefined ? row.last_score : null,
    lastTest: row.last_test || null,
    lastDate: row.last_date || null,
    bookmarks: row.bookmarks || 0
  };
}

module.exports = { sql, initDB, formatProgress };

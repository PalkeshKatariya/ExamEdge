require('dotenv').config({ path: '.env.local' });

const { neon } = require('@neondatabase/serverless');
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3000;

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set. Copy .env.local.example to .env.local and add your Neon connection string.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

app.use(cors());
app.use(express.json());

// Serve the frontend HTML
app.use(express.static('.'));

// Initialize Database Tables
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
  console.log('✅ Database tables ready');
}

function formatProgress(row) {
  if (!row) return { testsTaken: 0, highestScore: 0, lastScore: null, lastTest: null, lastDate: null, bookmarks: 0 };
  return {
    testsTaken: row.tests_taken || 0,
    highestScore: row.highest_score || 0,
    lastScore: row.last_score !== undefined ? row.last_score : null,
    lastTest: row.last_test || null,
    lastDate: row.last_date || null,
    bookmarks: row.bookmarks || 0
  };
}

// ── Routes ────────────────────────────────────────────────────────────────────

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const existing = await sql`SELECT id FROM users WHERE email = ${email.toLowerCase()}`;
    if (existing.length > 0) return res.status(400).json({ ok: false, message: 'Email already registered.' });

    const result = await sql`
      INSERT INTO users (name, email, password) VALUES (${name}, ${email.toLowerCase()}, ${password}) RETURNING id
    `;
    const userId = result[0].id;
    await sql`INSERT INTO progress (user_id) VALUES (${userId})`;

    res.json({ ok: true, user: { id: userId, name, email: email.toLowerCase(), progress: formatProgress(null) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const users = await sql`SELECT * FROM users WHERE email = ${email.toLowerCase()}`;
    if (users.length === 0) return res.status(400).json({ ok: false, message: 'No account found with that email.' });

    const user = users[0];
    if (user.password !== password) return res.status(400).json({ ok: false, message: 'Incorrect password.' });

    const progressRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, progress: formatProgress(progressRows[0]) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email, newPassword } = req.body;
  try {
    const users = await sql`SELECT * FROM users WHERE email = ${email.toLowerCase()}`;
    if (users.length === 0) return res.status(400).json({ ok: false, message: 'No account found with that email.' });

    await sql`UPDATE users SET password = ${newPassword} WHERE id = ${users[0].id}`;
    res.json({ ok: true, message: 'Password reset successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

app.get('/api/user/:email', async (req, res) => {
  try {
    const users = await sql`SELECT * FROM users WHERE email = ${decodeURIComponent(req.params.email).toLowerCase()}`;
    if (users.length === 0) return res.status(404).json({ ok: false, message: 'User not found' });

    const user = users[0];
    const progressRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, progress: formatProgress(progressRows[0]) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

app.post('/api/user/progress', async (req, res) => {
  const { email, scorePercent, category, bookmarkedCount } = req.body;
  try {
    const users = await sql`SELECT * FROM users WHERE email = ${email.toLowerCase()}`;
    if (users.length === 0) return res.status(404).json({ ok: false, message: 'User not found' });

    const user = users[0];
    const progressRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    const current = progressRows[0] || {};

    const newTestsTaken = (current.tests_taken || 0) + 1;
    const newHighestScore = Math.max(current.highest_score || 0, scorePercent);
    const newLastDate = new Date().toLocaleDateString();

    await sql`
      UPDATE progress
      SET tests_taken = ${newTestsTaken}, highest_score = ${newHighestScore},
          last_score = ${scorePercent}, last_test = ${category || 'General'},
          last_date = ${newLastDate}, bookmarks = ${bookmarkedCount || 0}
      WHERE user_id = ${user.id}
    `;

    const updated = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, progress: formatProgress(updated[0]) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`   Open: http://localhost:${PORT}/mocktest-platform.html`);
  });
}).catch(err => {
  console.error('Failed to connect to database:', err.message);
  process.exit(1);
});

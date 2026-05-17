const { sql, initDB, formatProgress } = require('../_db');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ ok: false, message: 'Name, email and password are required.' });
  }

  try {
    await initDB();

    const existing = await sql`SELECT id FROM users WHERE email = ${email.toLowerCase()}`;
    if (existing.length > 0) {
      return res.status(400).json({ ok: false, message: 'Email already registered.' });
    }

    const result = await sql`
      INSERT INTO users (name, email, password)
      VALUES (${name}, ${email.toLowerCase()}, ${password})
      RETURNING id
    `;

    const userId = result[0].id;
    await sql`INSERT INTO progress (user_id) VALUES (${userId})`;

    const progress = formatProgress(null);
    res.json({ ok: true, user: { id: userId, name, email: email.toLowerCase(), progress } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
};

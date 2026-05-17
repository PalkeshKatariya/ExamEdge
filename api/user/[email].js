const { sql, initDB, formatProgress } = require('../../_db');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ ok: false, message: 'Email is required.' });
  }

  try {
    await initDB();

    const users = await sql`SELECT * FROM users WHERE email = ${decodeURIComponent(email).toLowerCase()}`;
    if (users.length === 0) {
      return res.status(404).json({ ok: false, message: 'User not found' });
    }

    const user = users[0];
    const progressRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    const progress = formatProgress(progressRows[0]);

    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, progress } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
};

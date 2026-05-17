const { sql, initDB, formatProgress } = require('../_db');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ ok: false, message: 'Email and password are required.' });
  }

  try {
    await initDB();

    const users = await sql`SELECT * FROM users WHERE email = ${email.toLowerCase()}`;
    if (users.length === 0) {
      return res.status(400).json({ ok: false, message: 'No account found with that email.' });
    }

    const user = users[0];
    if (user.password !== password) {
      return res.status(400).json({ ok: false, message: 'Incorrect password.' });
    }

    const progressRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    const progress = formatProgress(progressRows[0]);

    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, progress } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
};

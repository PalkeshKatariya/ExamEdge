const { sql, initDB } = require('../_db');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const { email, newPassword } = req.body;
  if (!email || !newPassword) {
    return res.status(400).json({ ok: false, message: 'Email and new password are required.' });
  }

  try {
    await initDB();

    const users = await sql`SELECT * FROM users WHERE email = ${email.toLowerCase()}`;
    if (users.length === 0) {
      return res.status(400).json({ ok: false, message: 'No account found with that email.' });
    }

    await sql`UPDATE users SET password = ${newPassword} WHERE id = ${users[0].id}`;
    res.json({ ok: true, message: 'Password reset successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
};

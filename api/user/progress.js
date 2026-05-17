const { sql, initDB, formatProgress } = require('../../_db');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const { email, scorePercent, category, bookmarkedCount } = req.body;
  if (!email || scorePercent === undefined) {
    return res.status(400).json({ ok: false, message: 'Email and scorePercent are required.' });
  }

  try {
    await initDB();

    const users = await sql`SELECT * FROM users WHERE email = ${email.toLowerCase()}`;
    if (users.length === 0) {
      return res.status(404).json({ ok: false, message: 'User not found' });
    }

    const user = users[0];
    const progressRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    const current = progressRows[0] || {};

    const newTestsTaken = (current.tests_taken || 0) + 1;
    const newHighestScore = Math.max(current.highest_score || 0, scorePercent);
    const newLastDate = new Date().toLocaleDateString();

    await sql`
      UPDATE progress
      SET tests_taken = ${newTestsTaken},
          highest_score = ${newHighestScore},
          last_score = ${scorePercent},
          last_test = ${category || 'General'},
          last_date = ${newLastDate},
          bookmarks = ${bookmarkedCount || 0}
      WHERE user_id = ${user.id}
    `;

    const updatedRows = await sql`SELECT * FROM progress WHERE user_id = ${user.id}`;
    const progress = formatProgress(updatedRows[0]);

    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, progress } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Server error' });
  }
};

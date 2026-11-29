import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { clean } from '../utils/clean.js';
import { cardSelect, formatCard } from '../db/cards.js';
import { publicUser } from '../utils/users.js';

export const router = Router();

// Lists cards created by the current user.
router.get('/users/me/cards', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(`${cardSelect} WHERE c.user_id = ? ORDER BY c.created_at DESC, c.id DESC`, [req.userId, req.userId, req.userId]);
    res.json({ cards: rows.map(formatCard) });
  } catch (error) { next(error); }
});

// Searches public user profiles by username.
router.get('/users/search', requireAuth, async (req, res, next) => {
  try {
    const query = clean(req.query.q).toLowerCase();
    if (query.length < 2 || query.length > 30) return res.json({ users: [] });
    const [rows] = await pool.execute(
      'SELECT id, username, name, org, bio, created_at FROM users WHERE LOCATE(?, username) > 0 ORDER BY username LIMIT 20',
      [query]
    );
    res.json({ users: rows.map(publicUser) });
  } catch (error) { next(error); }
});

// Returns a public user profile and their posts.
router.get('/users/:id', requireAuth, async (req, res, next) => {
  try {
    const [users] = await pool.execute('SELECT id, username, name, org, bio, created_at FROM users WHERE id = ?', [req.params.id]);
    if (!users[0]) return res.status(404).json({ error: 'User not found.' });
    const [cards] = await pool.execute(`${cardSelect} WHERE c.user_id = ? ORDER BY c.created_at DESC, c.id DESC`, [req.userId, req.userId, req.params.id]);
    res.json({ user: publicUser(users[0]), cards: cards.map(formatCard) });
  } catch (error) { next(error); }
});

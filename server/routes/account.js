import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { clean } from '../utils/clean.js';
import bcrypt from 'bcrypt';
import { safeUser } from '../utils/users.js';
import { signToken } from '../utils/token.js';

export const router = Router();

const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// Registers a user and returns an authenticated session.
router.post('/register', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const username = clean(req.body.username).toLowerCase();
    const name = clean(req.body.name);
    const org = clean(req.body.org);
    const bio = clean(req.body.bio);
    if (bio.length > 120) {
      return res.status(400).json({ error: 'Bio must be 120 characters or fewer.' });
    }
    if (!validEmail(email) || !/^[a-z0-9_]{3,30}$/.test(username) || password.length < 8 || password.length > 128 || !name || !org || name.length > 100 || org.length > 150) {
      return res.status(400).json({ error: 'Enter a valid email, username, password of at least 8 characters, name, and organization.' });
    }
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO users (email, username, password_hash, name, org, bio) VALUES (?, ?, ?, ?, ?, ?)',
      [email, username, hash, name, org, bio]
    );
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [result.insertId]);
    res.status(201).json({ token: signToken(result.insertId), user: safeUser(rows[0]) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That email or username is already in use.' });
    next(error);
  }
});

// Logs in a user with email and password.
router.post('/login', async (req, res, next) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    res.json({ token: signToken(rows[0].id), user: safeUser(rows[0]) });
  } catch (error) { next(error); }
});

// Returns the current user's safe account details.
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [req.userId]);
    if (!rows[0]) return res.status(401).json({ error: 'Account no longer exists.' });
    res.json({ user: safeUser(rows[0]) });
  } catch (error) { next(error); }
});

// Updates the current user's profile and optional password.
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const name = clean(req.body.name);
    const username = clean(req.body.username).toLowerCase();
    const org = clean(req.body.org);
    const bio = clean(req.body.bio);
    if (bio.length > 120) {
      return res.status(400).json({ error: 'Bio must be 120 characters or fewer.' });
    }
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!/^[a-z0-9_]{3,30}$/.test(username) || !name || !org || name.length > 100 || org.length > 150 || (password && (password.length < 8 || password.length > 128))) {
      return res.status(400).json({ error: 'Username, name, and organization are required; a new password must be at least 8 characters.' });
    }
    if (password) {
      const currentPassword = req.body.currentPassword;
      if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 128) {
        return res.status(400).json({ error: 'Enter your current password to change it.' });
      }
      const [[user]] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [req.userId]);
      if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
      if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
        return res.status(403).json({ error: 'Current password is incorrect.' });
      }
      const hash = await bcrypt.hash(password, 12);
      const [result] = await pool.execute(
        'UPDATE users SET username = ?, name = ?, org = ?, bio = ?, password_hash = ? WHERE id = ? AND BINARY password_hash = ?',
        [username, name, org, bio, hash, req.userId, user.password_hash]
      );
      if (!result.affectedRows) {
        return res.status(409).json({ error: 'Your password changed while saving. Try again with your current password.' });
      }
    } else {
      await pool.execute('UPDATE users SET username = ?, name = ?, org = ?, bio = ? WHERE id = ?', [username, name, org, bio, req.userId]);
    }
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [req.userId]);
    res.json({ user: safeUser(rows[0]) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That username is already in use.' });
    next(error);
  }
});

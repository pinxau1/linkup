import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { clean } from '../utils/clean.js';

export const router = Router();

async function conversationForUser(id, userId, connection = pool) {
  const [rows] = await connection.execute(
    'SELECT id FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)',
    [id, userId, userId]
  );
  return rows[0];
}

// Lists the current user's conversations and their latest messages.
router.get('/conversations', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT c.id, u.id AS other_id, u.name AS other_name, u.org AS other_org,
        m.body AS last_message, m.created_at AS last_message_at,
        (SELECT MAX(incoming.id) FROM messages incoming
         WHERE incoming.conversation_id = c.id AND incoming.sender_id = u.id
        ) AS latest_incoming_message_id
       FROM conversations c
       JOIN users u ON u.id = IF(c.user_a = ?, c.user_b, c.user_a)
       LEFT JOIN messages m ON m.id = (
         SELECT m2.id FROM messages m2 WHERE m2.conversation_id = c.id ORDER BY m2.id DESC LIMIT 1
       )
       WHERE c.user_a = ? OR c.user_b = ?
       ORDER BY m.created_at DESC, m.id DESC`,
      [req.userId, req.userId, req.userId]
    );
    res.json({ conversations: rows.map((row) => ({
      id: row.id,
      other_user: { id: row.other_id, name: row.other_name, org: row.other_org },
      last_message: row.last_message,
      last_message_at: row.last_message_at,
      latest_incoming_message_id: row.latest_incoming_message_id
    })) });
  } catch (error) { next(error); }
});

// Lists all messages in a conversation visible to the current user.
router.get('/conversations/:id/messages', requireAuth, async (req, res, next) => {
  try {
    if (!(await conversationForUser(req.params.id, req.userId))) return res.status(404).json({ error: 'Conversation not found.' });
    const [rows] = await pool.execute(
      `SELECT m.id, m.sender_id, m.body, m.created_at, u.name AS sender_name
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = ? ORDER BY m.id ASC`,
      [req.params.id]
    );
    res.json({ messages: rows.map((row) => ({
      id: row.id,
      sender_id: row.sender_id,
      sender_name: row.sender_name,
      body: row.body,
      created_at: row.created_at
    })) });
  } catch (error) { next(error); }
});

// Sends a message to a conversation visible to the current user.
router.post('/conversations/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const body = clean(req.body.body);
    if (!body || body.length > 2000) return res.status(400).json({ error: 'Message must be between 1 and 2000 characters.' });
    if (!(await conversationForUser(req.params.id, req.userId))) return res.status(404).json({ error: 'Conversation not found.' });
    const [result] = await pool.execute('INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)', [req.params.id, req.userId, body]);
    const [rows] = await pool.execute(
      `SELECT m.id, m.sender_id, m.body, m.created_at, u.name AS sender_name
       FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?`,
      [result.insertId]
    );
    res.status(201).json({ message: rows[0] });
  } catch (error) { next(error); }
});

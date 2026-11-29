import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Authenticates protected API requests from their bearer token.
export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.userId = Number(payload.id);
    next();
  } catch {
    res.status(401).json({ error: 'Authentication required.' });
  }
}

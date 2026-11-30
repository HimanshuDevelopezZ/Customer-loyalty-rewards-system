import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

/**
 * Middleware to verify JWT and attach fresh user record to req.user.
 */
export function authenticate(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const user = db
        .prepare('SELECT id, name, email, role, points_balance, created_at FROM users WHERE id = ?')
        .get(payload.sub);

      if (!user) {
        return res.status(401).json({ error: 'User account not found.' });
      }

      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
  };
}

/**
 * Role guard middleware.
 */
export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: `Access denied. ${role} role required.` });
    }
    return next();
  };
}

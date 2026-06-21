import { verifyAccessToken } from '../services/tokenService.js';
import User from '../models/User.js';

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization header' });
  }
  try {
    const payload = verifyAccessToken(header.slice(7));
    const user = await User.findById(payload.sub);
    if (!user || !user.is_active) return res.status(401).json({ error: 'User not found or disabled' });
    req.user = user;
    req.tokenPayload = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export default authenticate;

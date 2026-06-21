import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import RefreshToken from '../models/RefreshToken.js';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;

function signAccessToken(user, extraPayload = {}) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, ...extraPayload },
    ACCESS_SECRET,
    { expiresIn: '15m' }
  );
}

function signAccessTokenForClient(user, clientId, scopes, expiresIn = 900) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, client_id: clientId, scope: scopes.join(' ') },
    ACCESS_SECRET,
    { expiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_SECRET);
}

async function issueRefreshToken(userId, clientId = null, scopes = [], ttlSeconds = 604800) {
  const raw = crypto.randomBytes(40).toString('hex');
  const hashed = crypto.createHash('sha256').update(raw).digest('hex');
  const expires_at = new Date(Date.now() + ttlSeconds * 1000);
  await RefreshToken.create({ token: hashed, user_id: userId, client_id: clientId, scopes, expires_at });
  return raw;
}

async function rotateRefreshToken(rawToken, clientId = null) {
  const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
  const stored = await RefreshToken.findOne({ token: hashed, is_revoked: false });
  if (!stored) throw Object.assign(new Error('Invalid refresh token'), { status: 401 });
  if (stored.expires_at < new Date()) {
    await stored.deleteOne();
    throw Object.assign(new Error('Refresh token expired'), { status: 401 });
  }
  if (clientId && stored.client_id !== clientId) throw Object.assign(new Error('Client mismatch'), { status: 401 });
  await stored.deleteOne();
  return issueRefreshToken(stored.user_id, stored.client_id, stored.scopes);
}

async function revokeRefreshToken(rawToken) {
  const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
  await RefreshToken.deleteOne({ token: hashed });
}

async function revokeAllUserTokens(userId) {
  await RefreshToken.deleteMany({ user_id: userId });
}

async function getRefreshTokenPayload(rawToken) {
  const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
  return RefreshToken.findOne({ token: hashed, is_revoked: false }).populate('user_id');
}

export { signAccessToken, signAccessTokenForClient, verifyAccessToken, issueRefreshToken, rotateRefreshToken, revokeRefreshToken, revokeAllUserTokens, getRefreshTokenPayload };

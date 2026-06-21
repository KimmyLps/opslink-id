import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Client from '../models/Client.js';
import AuthorizationCode from '../models/AuthorizationCode.js';
import User from '../models/User.js';
import authenticate from '../middleware/authenticate.js';
import { signAccessTokenForClient, issueRefreshToken, rotateRefreshToken, revokeRefreshToken, getRefreshTokenPayload } from '../services/tokenService.js';

const router = Router();
const ALLOWED_SCOPES = ['openid', 'profile', 'email'];

function validateScopes(requested) {
  return requested.filter(s => ALLOWED_SCOPES.includes(s));
}

// ── Discovery ─────────────────────────────────────────────────────────────────
router.get('/.well-known/openid-configuration', (req, res) => {
  const base = process.env.BACKEND_URL;
  res.json({
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    userinfo_endpoint: `${base}/oauth/userinfo`,
    revocation_endpoint: `${base}/oauth/revoke`,
    scopes_supported: ALLOWED_SCOPES,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'],
  });
});

// ── Authorization endpoint ────────────────────────────────────────────────────
router.get('/authorize', async (req, res) => {
  const { client_id, redirect_uri, scope, state, code_challenge, code_challenge_method, response_type } = req.query;
  if (response_type !== 'code') return res.status(400).json({ error: 'unsupported_response_type' });

  const client = await Client.findOne({ client_id, is_active: true });
  if (!client) return res.status(400).json({ error: 'invalid_client' });
  if (!client.redirect_uris.includes(redirect_uri)) return res.status(400).json({ error: 'invalid_redirect_uri' });

  const scopes = validateScopes((scope || '').split(' '));
  req.session.oauthRequest = { client_id, redirect_uri, scopes, state, code_challenge, code_challenge_method };

  const consentParams = new URLSearchParams({
    client_id,
    client_name: client.name,
    logo: client.logo_url || '',
    scopes: scopes.join(' '),
  });

  // if user has an active session, go straight to consent
  if (req.session.userId) {
    return res.redirect(`${process.env.FRONTEND_URL}/oauth/consent?${consentParams}`);
  }

  // not logged in → send to login, return here after
  const returnTo = encodeURIComponent(`${process.env.BACKEND_URL}/oauth/authorize?${new URLSearchParams(req.query)}`);
  res.redirect(`${process.env.FRONTEND_URL}/login?return_to=${returnTo}`);
});

router.post('/authorize', authenticate, async (req, res, next) => {
  try {
    const { allowed } = req.body;
    const oauthReq = req.session.oauthRequest;
    if (!oauthReq) return res.status(400).json({ error: 'No pending authorization request' });
    const { client_id, redirect_uri, scopes, state, code_challenge, code_challenge_method } = oauthReq;
    if (!allowed) {
      delete req.session.oauthRequest;
      return res.redirect(`${redirect_uri}?error=access_denied&state=${state}`);
    }
    const code = crypto.randomBytes(32).toString('base64url');
    await AuthorizationCode.create({
      code,
      client_id,
      user_id: req.user._id,
      redirect_uri,
      scopes,
      code_challenge,
      code_challenge_method: code_challenge_method || 'S256',
      expires_at: new Date(Date.now() + 5 * 60 * 1000),
    });
    delete req.session.oauthRequest;
    res.json({ redirectUri: `${redirect_uri}?code=${code}&state=${state}` });
  } catch (err) {
    next(err);
  }
});

// ── Token endpoint ────────────────────────────────────────────────────────────
router.post('/token', async (req, res, next) => {
  try {
    const { grant_type, code, redirect_uri, client_id, client_secret, code_verifier, refresh_token } = req.body;
    const client = await Client.findOne({ client_id, is_active: true });
    if (!client) return res.status(401).json({ error: 'invalid_client' });
    const secretValid = await bcrypt.compare(client_secret, client.client_secret);
    if (!secretValid) return res.status(401).json({ error: 'invalid_client' });

    if (grant_type === 'authorization_code') {
      const authCode = await AuthorizationCode.findOne({ code, client_id, used: false });
      if (!authCode || authCode.expires_at < new Date()) return res.status(400).json({ error: 'invalid_grant' });
      if (authCode.redirect_uri !== redirect_uri) return res.status(400).json({ error: 'invalid_grant' });
      if (authCode.code_challenge) {
        if (!code_verifier) return res.status(400).json({ error: 'invalid_grant' });
        const computed = crypto.createHash('sha256').update(code_verifier).digest('base64url');
        if (computed !== authCode.code_challenge) return res.status(400).json({ error: 'invalid_grant' });
      }
      authCode.used = true;
      await authCode.save();
      const user = await User.findById(authCode.user_id);
      if (!user || !user.is_active) return res.status(400).json({ error: 'invalid_grant' });
      const accessToken = signAccessTokenForClient(user, client_id, authCode.scopes, client.token_expiry.access_token);
      const refreshTokenRaw = await issueRefreshToken(user._id, client_id, authCode.scopes, client.token_expiry.refresh_token);
      return res.json({ access_token: accessToken, token_type: 'Bearer', expires_in: client.token_expiry.access_token, refresh_token: refreshTokenRaw, scope: authCode.scopes.join(' ') });
    }

    if (grant_type === 'refresh_token') {
      const stored = await getRefreshTokenPayload(refresh_token);
      if (!stored || stored.client_id !== client_id) return res.status(400).json({ error: 'invalid_grant' });
      const newRaw = await rotateRefreshToken(refresh_token, client_id);
      const user = await User.findById(stored.user_id);
      const accessToken = signAccessTokenForClient(user, client_id, stored.scopes, client.token_expiry.access_token);
      return res.json({ access_token: accessToken, token_type: 'Bearer', expires_in: client.token_expiry.access_token, refresh_token: newRaw, scope: stored.scopes.join(' ') });
    }

    res.status(400).json({ error: 'unsupported_grant_type' });
  } catch (err) {
    next(err);
  }
});

// ── Userinfo ──────────────────────────────────────────────────────────────────
router.get('/userinfo', authenticate, (req, res) => {
  const user = req.user;
  const scopes = (req.tokenPayload.scope || '').split(' ');
  const response = { sub: user._id.toString() };
  if (scopes.includes('profile')) { response.name = user.display_name; response.picture = user.avatar_url; response.locale = user.locale; }
  if (scopes.includes('email')) { response.email = user.email; response.email_verified = user.email_verified; }
  res.json(response);
});

// ── Revoke ────────────────────────────────────────────────────────────────────
router.post('/revoke', async (req, res) => {
  const { token } = req.body;
  if (token) await revokeRefreshToken(token).catch(() => {});
  res.json({ ok: true });
});

export default router;

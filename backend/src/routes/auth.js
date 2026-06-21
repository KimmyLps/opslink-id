import { Router } from 'express';
import passport from 'passport';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import { signAccessToken, issueRefreshToken, rotateRefreshToken, revokeRefreshToken, getRefreshTokenPayload, verifyAccessToken } from '../services/tokenService.js';
import { unlinkProvider, upsertOAuthUser, linkProviderToUser } from '../services/oauthService.js';
import { generateAuthUrl, exchangeCode } from '../services/lineService.js';
import authenticate from '../middleware/authenticate.js';

const router = Router();
const FRONTEND_URL = process.env.FRONTEND_URL;
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

async function finishOAuth(req, res) {
  try {
    let targetUser = req.user;

    // linking mode: attach provider to the existing logged-in user
    if (req.session.linkingUserId) {
      const linkingUserId = req.session.linkingUserId;
      delete req.session.linkingUserId;

      const oauthUser = req.user; // may be a brand-new user created by upsertOAuthUser
      const providerEntry = oauthUser.providers[0];
      targetUser = await linkProviderToUser(linkingUserId, providerEntry.toObject?.() ?? providerEntry);

      // delete the temporary user that upsertOAuthUser may have created
      if (oauthUser._id.toString() !== linkingUserId.toString()) {
        await User.findByIdAndDelete(oauthUser._id);
      }
    }

    const accessToken = signAccessToken(targetUser);
    const refreshToken = await issueRefreshToken(targetUser._id);
    res.cookie('refresh_token', refreshToken, REFRESH_COOKIE_OPTS);
    req.session.userId = targetUser._id.toString();
    const returnTo = req.session.oauthReturnTo;
    delete req.session.oauthReturnTo;
    const callbackUrl = returnTo
      ? `${FRONTEND_URL}/auth/callback?token=${accessToken}&return_to=${encodeURIComponent(returnTo)}`
      : `${FRONTEND_URL}/auth/callback?token=${accessToken}`;
    res.redirect(callbackUrl);
  } catch {
    res.redirect(`${FRONTEND_URL}/auth/error`);
  }
}

// ── Link-init: set session flag so the next OAuth callback links instead of logs in ──
router.post('/link-init/:provider', authenticate, (req, res) => {
  const supported = ['google', 'github', 'facebook', 'line'];
  if (!supported.includes(req.params.provider)) {
    return res.status(400).json({ error: 'Unsupported provider' });
  }
  req.session.linkingUserId = req.user._id.toString();
  req.session.save(err => {
    if (err) return res.status(500).json({ error: 'Session save failed' });
    res.json({ ok: true });
  });
});

// ── Google ────────────────────────────────────────────────────────────────────
router.get('/google', (req, res, next) => {
  if (req.query.return_to) req.session.oauthReturnTo = req.query.return_to;
  passport.authenticate('google')(req, res, next);
});
router.get('/google/callback', passport.authenticate('google', { session: false, failureRedirect: `${FRONTEND_URL}/auth/error` }), finishOAuth);

// ── GitHub ────────────────────────────────────────────────────────────────────
router.get('/github', (req, res, next) => {
  if (!process.env.GITHUB_CLIENT_ID) return res.status(503).json({ error: 'GitHub OAuth not configured' });
  passport.authenticate('github')(req, res, next);
});
router.get('/github/callback', (req, res, next) => {
  passport.authenticate('github', { session: false, failureRedirect: `${FRONTEND_URL}/auth/error` })(req, res, next);
}, finishOAuth);

// ── Facebook ──────────────────────────────────────────────────────────────────
router.get('/facebook', (req, res, next) => {
  if (!process.env.FACEBOOK_APP_ID) return res.status(503).json({ error: 'Facebook OAuth not configured' });
  passport.authenticate('facebook', { scope: ['email'] })(req, res, next);
});
router.get('/facebook/callback', (req, res, next) => {
  passport.authenticate('facebook', { session: false, failureRedirect: `${FRONTEND_URL}/auth/error` })(req, res, next);
}, finishOAuth);

// ── Line (manual PKCE) ────────────────────────────────────────────────────────
router.get('/line', (req, res) => {
  if (!process.env.LINE_CLIENT_ID) return res.status(503).json({ error: 'Line OAuth not configured' });
  if (req.query.return_to) req.session.oauthReturnTo = req.query.return_to;
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');
  req.session.lineState = state;
  req.session.lineCodeVerifier = codeVerifier;
  res.redirect(generateAuthUrl(state, codeChallenge));
});

router.get('/line/callback', async (req, res) => {
  const { code, state } = req.query;
  if (state !== req.session.lineState) return res.redirect(`${FRONTEND_URL}/auth/error`);
  try {
    const profile = await exchangeCode(code, req.session.lineCodeVerifier);
    const oauthUser = await upsertOAuthUser({ provider: 'line', ...profile });

    let targetUser = oauthUser;
    if (req.session.linkingUserId) {
      const linkingUserId = req.session.linkingUserId;
      delete req.session.linkingUserId;
      const providerEntry = oauthUser.providers[0];
      targetUser = await linkProviderToUser(linkingUserId, providerEntry.toObject?.() ?? providerEntry);
      if (oauthUser._id.toString() !== linkingUserId.toString()) {
        await User.findByIdAndDelete(oauthUser._id);
      }
    }

    const accessToken = signAccessToken(targetUser);
    const refreshToken = await issueRefreshToken(targetUser._id);
    res.cookie('refresh_token', refreshToken, REFRESH_COOKIE_OPTS);
    req.session.userId = targetUser._id.toString();
    res.redirect(`${FRONTEND_URL}/auth/callback?token=${accessToken}`);
  } catch {
    res.redirect(`${FRONTEND_URL}/auth/error`);
  }
});

// ── Email / Password ──────────────────────────────────────────────────────────
router.post('/register', async (req, res, next) => {
  try {
    const { email, password, displayName } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists && exists.password_hash) return res.status(409).json({ error: 'Email already registered' });
    const password_hash = await bcrypt.hash(password, 12);
    let user;
    if (exists) {
      exists.password_hash = password_hash;
      if (displayName) exists.display_name = displayName;
      await exists.save();
      user = exists;
    } else {
      user = await User.create({ email: email.toLowerCase(), password_hash, display_name: displayName });
    }
    const accessToken = signAccessToken(user);
    const refreshToken = await issueRefreshToken(user._id);
    res.cookie('refresh_token', refreshToken, REFRESH_COOKIE_OPTS);
    req.session.userId = user._id.toString();
    res.status(201).json({ accessToken, user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

router.post('/login', (req, res, next) => {
  passport.authenticate('local', { session: false }, async (err, user, info) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: info?.message || 'Invalid credentials' });
    try {
      user.last_login_at = new Date();
      user.last_login_provider = 'local';
      user.login_count += 1;
      await user.save();
      const accessToken = signAccessToken(user);
      const refreshToken = await issueRefreshToken(user._id);
      res.cookie('refresh_token', refreshToken, REFRESH_COOKIE_OPTS);
      req.session.userId = user._id.toString();
      res.json({ accessToken, user: user.toPublic() });
    } catch (e) {
      next(e);
    }
  })(req, res, next);
});

// ── Token management ──────────────────────────────────────────────────────────
router.post('/refresh', async (req, res, next) => {
  try {
    const raw = req.cookies?.refresh_token;
    if (!raw) return res.status(401).json({ error: 'No refresh token' });
    const stored = await getRefreshTokenPayload(raw);
    if (!stored) return res.status(401).json({ error: 'Invalid refresh token' });
    const newRaw = await rotateRefreshToken(raw);
    const accessToken = signAccessToken(stored.user_id);
    res.cookie('refresh_token', newRaw, REFRESH_COOKIE_OPTS);
    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res) => {
  const raw = req.cookies?.refresh_token;
  if (raw) await revokeRefreshToken(raw).catch(() => {});
  res.clearCookie('refresh_token');
  res.json({ ok: true });
});

// ── Authenticated routes ───────────────────────────────────────────────────────
router.get('/me', authenticate, (req, res) => res.json({ user: req.user.toPublic() }));

router.post('/me/sync-provider', authenticate, async (req, res, next) => {
  try {
    const { provider } = req.body;
    const user = req.user;
    const p = user.providers.find(x => x.name === provider);
    if (!p) return res.status(404).json({ error: 'Provider not linked' });
    if (p.display_name) user.display_name = p.display_name;
    if (p.avatar_url)   user.avatar_url   = p.avatar_url;
    if (p.locale)       user.locale       = p.locale;
    // fill email/phone if user doesn't have one yet
    if (!user.email && p.email)   { user.email = p.email.toLowerCase(); user.email_verified = p.email_verified ?? true; }
    if (!user.phone && p.phone)   { user.phone = p.phone; user.phone_verified = true; }
    await user.save();
    res.json({ user: user.toPublic() });
  } catch (err) { next(err); }
});

router.delete('/providers/:provider', authenticate, async (req, res, next) => {
  try {
    const user = await unlinkProvider(req.user._id, req.params.provider);
    res.json({ user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

router.post('/verify', async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ valid: false });
    const payload = verifyAccessToken(token);
    res.json({ valid: true, userId: payload.sub, role: payload.role, clientId: payload.client_id || null });
  } catch {
    res.json({ valid: false });
  }
});

export default router;

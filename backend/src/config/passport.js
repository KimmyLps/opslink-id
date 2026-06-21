import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { upsertOAuthUser } from '../services/oauthService.js';

passport.serializeUser((user, done) => done(null, user._id.toString()));
passport.deserializeUser(async (id, done) => {
  try { done(null, await User.findById(id)); } catch (err) { done(err); }
});

// ── Google ────────────────────────────────────────────────────────────────────
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: `${process.env.BACKEND_URL}/auth/google/callback`,
  scope: ['profile', 'email'],
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const j = profile._json;
    // upgrade avatar to 400px
    const avatarUrl = (profile.photos?.[0]?.value || '').replace(/=s\d+-c$/, '=s400-c');
    await upsertOAuthUser({
      provider: 'google',
      providerId: profile.id,
      email: profile.emails?.[0]?.value || null,
      emailVerified: profile.emails?.[0]?.verified ?? j?.email_verified ?? false,
      displayName: profile.displayName,
      givenName: profile.name?.givenName,
      familyName: profile.name?.familyName,
      avatarUrl,
      locale: j?.locale,
      accessToken,
      refreshToken,
      tokenExpiresAt: null,
      scopes: ['profile', 'email'],
      raw: j,
    }).then(u => done(null, u));
  } catch (err) { done(err); }
}));

// ── GitHub ────────────────────────────────────────────────────────────────────
if (process.env.GITHUB_CLIENT_ID) {
  passport.use(new GitHubStrategy({
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: `${process.env.BACKEND_URL}/auth/github/callback`,
    scope: ['user:email', 'read:user'],
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const j = profile._json;
      const email = profile.emails?.find(e => e.primary)?.value || profile.emails?.[0]?.value || null;
      // GitHub avatar: append ?s=400 for larger size
      const avatarUrl = j?.avatar_url ? `${j.avatar_url}&s=400` : null;
      await upsertOAuthUser({
        provider: 'github',
        providerId: profile.id.toString(),
        email,
        emailVerified: profile.emails?.find(e => e.primary)?.verified ?? false,
        displayName: profile.displayName || j?.name || j?.login,
        username: j?.login,
        avatarUrl,
        bio: j?.bio || null,
        website: j?.blog || null,
        location: j?.location || null,
        accessToken,
        refreshToken,
        tokenExpiresAt: null,
        scopes: ['user:email', 'read:user'],
        raw: j,
      }).then(u => done(null, u));
    } catch (err) { done(err); }
  }));
}

// ── Facebook ──────────────────────────────────────────────────────────────────
if (process.env.FACEBOOK_APP_ID) {
  passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: `${process.env.BACKEND_URL}/auth/facebook/callback`,
    profileFields: ['id', 'displayName', 'name', 'photos', 'email', 'locale', 'link'],
    enableProof: true,
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const j = profile._json;
      const avatarUrl = `https://graph.facebook.com/${profile.id}/picture?type=large&access_token=${accessToken}`;
      await upsertOAuthUser({
        provider: 'facebook',
        providerId: profile.id,
        email: profile.emails?.[0]?.value || null,
        displayName: profile.displayName,
        givenName: profile.name?.givenName,
        familyName: profile.name?.familyName,
        avatarUrl,
        locale: j?.locale?.replace('_', '-') || null,
        website: j?.link || null,
        accessToken,
        refreshToken,
        tokenExpiresAt: null,
        scopes: ['email'],
        raw: j,
      }).then(u => done(null, u));
    } catch (err) { done(err); }
  }));
}

// ── Local (email + password) ──────────────────────────────────────────────────
passport.use(new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !user.password_hash) return done(null, false, { message: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return done(null, false, { message: 'Invalid credentials' });
    if (!user.is_active) return done(null, false, { message: 'Account disabled' });
    return done(null, user);
  } catch (err) { done(err); }
}));

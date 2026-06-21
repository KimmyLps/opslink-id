import CryptoJS from 'crypto-js';
import User from '../models/User.js';

const ENCRYPT_KEY = process.env.TOKEN_ENCRYPT_KEY;

function encrypt(text) {
  if (!text) return null;
  return CryptoJS.AES.encrypt(text, ENCRYPT_KEY).toString();
}

function decrypt(cipherText) {
  if (!cipherText) return null;
  return CryptoJS.AES.decrypt(cipherText, ENCRYPT_KEY).toString(CryptoJS.enc.Utf8);
}

async function upsertOAuthUser({
  provider, providerId, email, emailVerified, phone,
  displayName, givenName, familyName, avatarUrl,
  username, locale, bio, website, location,
  accessToken, refreshToken, tokenExpiresAt, scopes, raw,
}) {
  const providerData = {
    name: provider,
    provider_id: providerId,
    display_name: displayName,
    given_name: givenName,
    family_name: familyName,
    email: email || null,
    email_verified: emailVerified ?? !!email,
    avatar_url: avatarUrl,
    username: username || null,
    locale: locale || null,
    bio: bio || null,
    website: website || null,
    location: location || null,
    phone: phone || null,
    access_token: encrypt(accessToken),
    refresh_token: encrypt(refreshToken),
    token_expires_at: tokenExpiresAt,
    scopes: scopes || [],
    raw,
    last_used_at: new Date(),
  };

  // 1. Find by provider id
  let user = await User.findOne({ 'providers.name': provider, 'providers.provider_id': providerId });
  if (user) {
    const idx = user.providers.findIndex(p => p.name === provider && p.provider_id === providerId);
    Object.assign(user.providers[idx], providerData);
    user.last_login_at = new Date();
    user.last_login_provider = provider;
    user.login_count += 1;
    await user.save();
    return user;
  }

  // 2. Find by email or phone (account linking)
  const orConditions = [];
  if (email) orConditions.push({ email: email.toLowerCase() });
  if (phone) orConditions.push({ phone });

  if (orConditions.length > 0) {
    user = await User.findOne({ $or: orConditions });
    if (user) {
      user.providers.push({ ...providerData, linked_at: new Date() });
      if (!user.avatar_url) user.avatar_url = avatarUrl;
      // fill in email/phone if user didn't have them yet
      if (!user.email && email) { user.email = email.toLowerCase(); user.email_verified = true; }
      if (!user.phone && phone) { user.phone = phone; user.phone_verified = true; }
      user.last_login_at = new Date();
      user.last_login_provider = provider;
      user.login_count += 1;
      await user.save();
      return user;
    }
  }

  // 3. Create new user
  user = await User.create({
    email: email ? email.toLowerCase() : undefined,
    email_verified: emailVerified ?? !!email,
    phone: phone || undefined,
    phone_verified: !!phone,
    display_name: displayName,
    avatar_url: avatarUrl,
    locale: locale || undefined,
    providers: [{ ...providerData, linked_at: new Date() }],
    last_login_at: new Date(),
    last_login_provider: provider,
    login_count: 1,
  });
  return user;
}

async function linkProviderToUser(userId, providerData) {
  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

  const alreadyLinked = user.providers.some(
    p => p.name === providerData.name && p.provider_id === providerData.provider_id
  );
  if (alreadyLinked) return user;

  // detach from any other account that has this provider (edge case)
  await User.updateOne(
    { _id: { $ne: userId }, 'providers.name': providerData.name, 'providers.provider_id': providerData.provider_id },
    { $pull: { providers: { name: providerData.name, provider_id: providerData.provider_id } } }
  );

  user.providers.push({ ...providerData, linked_at: new Date() });
  if (!user.avatar_url && providerData.avatar_url) user.avatar_url = providerData.avatar_url;
  await user.save();
  return user;
}

async function unlinkProvider(userId, providerName) {
  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

  const remaining = user.providers.filter(p => p.name !== providerName);
  if (remaining.length === 0 && !user.password_hash) {
    throw Object.assign(new Error('Cannot unlink last provider without a password set'), { status: 400 });
  }
  user.providers = remaining;
  await user.save();
  return user;
}

export { upsertOAuthUser, linkProviderToUser, unlinkProvider, encrypt, decrypt };

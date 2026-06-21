const LINE_CLIENT_ID = process.env.LINE_CLIENT_ID;
const LINE_CLIENT_SECRET = process.env.LINE_CLIENT_SECRET;
const LINE_REDIRECT_URI = process.env.LINE_REDIRECT_URI;

function generateAuthUrl(state, codeChallenge) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: LINE_CLIENT_ID,
    redirect_uri: LINE_REDIRECT_URI,
    state,
    // phone requires LINE's "phone number verification feature" approval
    // included here; if not approved LINE will silently ignore it
    scope: 'profile openid email phone',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });
  return `https://access.line.me/oauth2/v2.1/authorize?${params}`;
}

async function exchangeCode(code, codeVerifier) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: LINE_REDIRECT_URI,
    client_id: LINE_CLIENT_ID,
    client_secret: LINE_CLIENT_SECRET,
    code_verifier: codeVerifier,
  });

  const tokenRes = await fetch('https://api.line.me/oauth2/v2.1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!tokenRes.ok) throw new Error('Line token exchange failed');
  const tokenData = await tokenRes.json();

  const profileRes = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!profileRes.ok) throw new Error('Line profile fetch failed');
  const profile = await profileRes.json();

  let email = null;
  let phone = null;

  if (tokenData.id_token) {
    try {
      const payload = JSON.parse(Buffer.from(tokenData.id_token.split('.')[1], 'base64url').toString());
      email = payload.email || null;
      // phone_number is only available if LINE approved the phone scope
      if (payload.phone_number) {
        // normalize to E.164-ish: strip spaces/dashes
        phone = payload.phone_number.replace(/[\s\-\(\)]/g, '');
      }
    } catch { /* malformed id_token — skip */ }
  }

  // append /large for 200px portrait (LINE's max public size)
  const avatarUrl = profile.pictureUrl ? `${profile.pictureUrl}/large` : null;

  return {
    providerId: profile.userId,
    displayName: profile.displayName,
    avatarUrl,
    bio: profile.statusMessage || null,
    email,
    phone,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token || null,
    tokenExpiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
    scopes: tokenData.scope ? tokenData.scope.split(' ') : [],
    raw: { profile, tokenData },
  };
}

export { generateAuthUrl, exchangeCode };

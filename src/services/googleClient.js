export function createGoogleClient({ clientId, clientSecret, redirectUri }) {
  const isFilled = (value) => typeof value === 'string' && value.trim() !== '';
  const isConfigured = isFilled(clientId) && isFilled(clientSecret) && isFilled(redirectUri);

  return {
    isConfigured,
    buildAuthUrl(state) {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.searchParams.set('client_id', clientId);
      url.searchParams.set('redirect_uri', redirectUri);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('scope', 'openid email profile');
      url.searchParams.set('state', state);
      return url.toString();
    },

    async getProfile(code) {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (!tokenResponse.ok) {
        throw new Error(`Google token exchange failed: ${tokenResponse.status}`);
      }

      const { access_token } = await tokenResponse.json();

      const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!profileResponse.ok) {
        throw new Error(`Google profile fetch failed: ${profileResponse.status}`);
      }

      const profile = await profileResponse.json();

      return {
        sub: profile.sub,
        email: profile.email,
        emailVerified: profile.email_verified === true,
        name: profile.name,
      };
    },
  };
}

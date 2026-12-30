import { createHash } from 'node:crypto';
import { SignJWT, exportJWK, generateKeyPair, type JWTPayload } from 'jose';

const now = () => Math.floor(Date.now() / 1000);

/** Reads `id:secret` from a Basic header. OAuth has each half URL-encoded first. */
function basicCredentials(request: Request): string {
  const [, encoded = ''] =
    request.headers.get('authorization')?.split(' ') ?? [];
  return decodeURIComponent(Buffer.from(encoded, 'base64').toString());
}

/** Changes to make to an otherwise valid ID token. */
export interface Tampering {
  claims?: JWTPayload;
  /** Signs with a key that isn't Cognito's. */
  forged?: boolean;
}

/**
 * Stands in for Cognito inside a test. It answers the three requests our server makes,
 * and like the real thing, only swaps a code for tokens if the PKCE verifier, the
 * redirect address and the client secret are all right.
 */
export async function createFakeCognito(issuer: string, clientId: string) {
  const real = await generateKeyPair('RS256');
  const forger = await generateKeyPair('RS256');
  const key = { ...(await exportJWK(real.publicKey)), kid: 'key-1' };
  const codes = new Map<string, URLSearchParams & { tampering?: Tampering }>();

  async function token(request: Request) {
    const form = new URLSearchParams(await request.text());
    const code = form.get('code') ?? '';
    const sent = codes.get(code);
    codes.delete(code); // A code works once.

    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    const authorized =
      sent?.get('code_challenge') === challenge &&
      sent.get('redirect_uri') === form.get('redirect_uri') &&
      basicCredentials(request) === `${clientId}:test-secret`;
    if (!authorized) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }

    const { claims, forged } = sent.tampering ?? {};
    const idToken = await new SignJWT({
      sub: 'ann',
      email: 'ann@example.com',
      token_use: 'id',
      nonce: sent.get('nonce'),
      iss: issuer,
      aud: clientId,
      iat: now(),
      exp: now() + 3600,
      ...claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'key-1' })
      .sign(forged ? forger.privateKey : real.privateKey);
    return Response.json({
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: idToken,
      access_token: 'the-access-token',
      refresh_token: 'the-refresh-token',
    });
  }

  return {
    /** Replaces the global `fetch`. */
    async fetch(input: RequestInfo | URL, init?: RequestInit) {
      const request = new Request(input, init);
      switch (request.url) {
        case `${issuer}/.well-known/openid-configuration`:
          return Response.json({
            issuer,
            authorization_endpoint: 'https://login.test/oauth2/authorize',
            token_endpoint: 'https://login.test/oauth2/token',
            end_session_endpoint: 'https://login.test/logout',
            jwks_uri: `${issuer}/.well-known/jwks.json`,
            response_types_supported: ['code'],
            subject_types_supported: ['public'],
            id_token_signing_alg_values_supported: ['RS256'],
          });
        case `${issuer}/.well-known/jwks.json`:
          return Response.json({ keys: [key] });
        case 'https://login.test/oauth2/token':
          return token(request);
        default:
          throw new Error(`Unexpected request to ${request.url}`);
      }
    },

    /** Someone signs in on Cognito's page. Returns where Cognito sends them next. */
    signIn(authorizeUrl: string, tampering?: Tampering): URL {
      const { searchParams } = new URL(authorizeUrl);
      const code = `code-${codes.size}-${Math.random()}`;
      codes.set(code, Object.assign(searchParams, { tampering }));
      const callback = new URL(searchParams.get('redirect_uri')!);
      callback.searchParams.set('code', code);
      callback.searchParams.set('state', searchParams.get('state')!);
      return callback;
    },
  };
}

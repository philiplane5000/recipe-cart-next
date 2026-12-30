import 'server-only';
import * as client from 'openid-client';
import type { UserIdentity } from '@/models/user';
import { appUrl, cognitoSettings } from './config';
import type { LoginAttempt } from './cookies';
import { AuthError } from './log';

const CALLBACK_PATH = '/auth/callback';

let configuration: Promise<client.Configuration> | undefined;

/** Fetches Cognito's addresses and settings once, on the first sign-in. */
async function getConfiguration(): Promise<client.Configuration> {
  if (!configuration) {
    const { issuer, clientId, clientSecret } = cognitoSettings();
    configuration = client.discovery(
      issuer,
      clientId,
      undefined,
      client.ClientSecretBasic(clientSecret),
      // Checks each ID token's signature. This is off by default, and without it a
      // token signed with the wrong key is accepted.
      { execute: [client.enableNonRepudiationChecks] },
    );
    // If Cognito couldn't be reached, let the next sign-in try again.
    configuration.catch(() => (configuration = undefined));
  }
  return configuration;
}

/**
 * Step 1 of a sign-in: where to send the browser, and what to remember until it's back.
 *
 * - `state` shows that the browser coming back is the one we sent.
 * - `nonce` shows that the ID token was issued for this sign-in.
 * - `codeVerifier` is a secret we reveal only when swapping the code for tokens (PKCE).
 *   Cognito sees just its hash until then, so a stolen code is useless.
 */
export async function startLogin(
  returnTo: string,
): Promise<{ url: URL; attempt: LoginAttempt }> {
  const config = await getConfiguration();
  const attempt = {
    state: client.randomState(),
    nonce: client.randomNonce(),
    codeVerifier: client.randomPKCECodeVerifier(),
    returnTo,
  };

  const url = client.buildAuthorizationUrl(config, {
    redirect_uri: appUrl(CALLBACK_PATH).href,
    // Only an ID token. We don't ask for the email address or anything else.
    scope: 'openid',
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: await client.calculatePKCECodeChallenge(
      attempt.codeVerifier,
    ),
    code_challenge_method: 'S256',
  });
  return { url, attempt };
}

/**
 * Step 2 of a sign-in: swaps the code in the callback URL for tokens, checks them, and
 * returns who signed in. Throws if any check fails.
 *
 * The tokens go no further than this function. Nothing in the app uses them once we
 * know who the person is, so they're never stored.
 */
export async function finishLogin(
  query: string,
  attempt: LoginAttempt,
): Promise<UserIdentity> {
  // openid-client checks the state, and the ID token's signature, issuer, audience,
  // expiry and nonce.
  const tokens = await client.authorizationCodeGrant(
    await getConfiguration(),
    appUrl(CALLBACK_PATH + query),
    {
      expectedState: attempt.state,
      expectedNonce: attempt.nonce,
      pkceCodeVerifier: attempt.codeVerifier,
      idTokenExpected: true,
    },
  );

  // `token_use` is Cognito's own claim, so openid-client doesn't check it.
  const claims = tokens.claims();
  if (claims?.token_use !== 'id') throw new AuthError('WRONG_TOKEN_USE');

  return { issuer: claims.iss, subject: claims.sub };
}

/** Where to send the browser to sign out of Cognito, which then sends it to our home page. */
export async function logoutUrl(): Promise<URL> {
  return client.buildEndSessionUrl(await getConfiguration(), {
    // Cognito's own name for this setting. The address must be exactly the same as the
    // sign-out URL on the app client.
    logout_uri: appUrl('/').href,
  });
}

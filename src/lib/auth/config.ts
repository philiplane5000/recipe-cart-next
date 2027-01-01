import 'server-only';
import { AuthError } from './log';

/**
 * Sign-in settings from the environment.
 *
 * Read when they're needed, not at import, so the rest of the app builds and runs
 * without them.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new AuthError(`MISSING_${name}`);
  return value;
}

/** The app's public address. Behind a proxy, a request's own URL may differ from it. */
export const appUrl = (path: string) => new URL(path, required('APP_URL'));

/** The app also runs without these settings. Nobody can be signed in then. */
export const isSignInSetUp = () => Boolean(process.env.APP_URL);

export const cognitoSettings = () => ({
  issuer: new URL(required('COGNITO_ISSUER')),
  clientId: required('COGNITO_CLIENT_ID'),
  clientSecret: required('COGNITO_CLIENT_SECRET'),
});

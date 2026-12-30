/** A sign-in failure of our own, with a code that's safe to log. */
export class AuthError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'AuthError';
  }
}

interface AuthEvent {
  event: 'login' | 'logout' | 'session-check';
  outcome: 'success' | 'failure';
  /** From `reasonCode`. */
  reason?: string;
  /** Our own `users._id`, never Cognito's or an email. */
  userId?: string;
}

/** Writes one line per event. Only these fields can reach the log. */
export function logAuthEvent({ event, outcome, reason, userId }: AuthEvent) {
  const line = JSON.stringify({ event, outcome, reason, userId });
  if (outcome === 'failure') console.warn('[auth]', line);
  else console.info('[auth]', line);
}

/**
 * Reduces an error to a short code.
 *
 * Never log the error itself: openid-client attaches the ID token's contents to it,
 * which can include someone's email.
 */
export function reasonCode(reason: unknown): string {
  const { error, code, name } = Object(reason) as Record<string, unknown>;
  // `error` is OAuth's own code, such as "invalid_grant", so it says the most. It can
  // come from the callback URL, which anyone can write, hence the strict pattern.
  const safe = [error, code, name].find(
    (value) => typeof value === 'string' && /^[\w.-]{1,64}$/.test(value),
  );
  return (safe as string | undefined) ?? 'UNKNOWN';
}

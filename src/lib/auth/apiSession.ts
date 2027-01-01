import 'server-only';
import type { SessionDocument } from '@/models/session';
import { isSameOrigin } from './sameOrigin';
import { getSession } from './session';

/**
 * For Route Handlers under `/api/` that change something. Call it before anything else,
 * inside the handler's `try`, because it throws if the database can't be reached.
 *
 * Returns the session, or the answer to send if the request isn't allowed:
 *
 *     const session = await requireApiSession(request);
 *     if (session instanceof Response) return session;
 */
export async function requireApiSession(
  request: Request,
): Promise<SessionDocument | Response> {
  if (!isSameOrigin(request)) {
    return Response.json(
      { error: 'This request must come from the app itself' },
      { status: 403 },
    );
  }
  return (
    (await getSession()) ??
    Response.json({ error: 'Sign in first' }, { status: 401 })
  );
}

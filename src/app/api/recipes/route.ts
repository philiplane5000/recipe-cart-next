import {
  describeDocumentValidationFailure,
  toMessages,
} from '@/lib/db/documentValidation';
import { requireApiSession } from '@/lib/auth/apiSession';
import { viewerId } from '@/lib/auth/session';
import { listVisible, submit } from '@/lib/db/recipes';
import { serverError } from '@/lib/serverError';
import { normalizeRecipeBody } from '@/models/recipe/normalize';
import type { RecipeInput } from '@/models/recipe';

/**
 * Creates a recipe that belongs to the caller.
 *
 * The body is untrusted and `request.json()` is typed `any`, so it is never
 * believed: `normalizeRecipeBody` shapes it without judging it, and the
 * collection's `$jsonSchema` decides whether it is storable. That is the same
 * authority the create form answers to, so neither write path can persist what the
 * other would reject.
 *
 * Bad input is a 422 naming the failing rules; only a genuine persistence failure
 * is a 500.
 */
export async function POST(request: Request) {
  try {
    const session = await requireApiSession(request);
    if (session instanceof Response) return session;

    let body: unknown;
    try {
      body = normalizeRecipeBody(await request.json());
    } catch {
      return Response.json(
        { error: 'Request body must be valid JSON' },
        { status: 400 },
      );
    }

    // Cast, not trust: the collection validator is what actually checks this.
    // The cast keeps submit()'s signature honest for its other caller.
    const result = await submit(body as RecipeInput, session.userId);
    return Response.json({ id: result.insertedId }, { status: 201 });
  } catch (reason) {
    const issues = describeDocumentValidationFailure(reason);
    if (issues) {
      return Response.json(
        { error: 'Recipe failed validation', details: toMessages(issues) },
        { status: 422 },
      );
    }

    return serverError(reason);
  }
}

/** Lists public recipes, plus the caller's own. */
export async function GET() {
  try {
    const result = await listVisible(await viewerId());
    return Response.json(result);
  } catch (reason) {
    return serverError(reason);
  }
}

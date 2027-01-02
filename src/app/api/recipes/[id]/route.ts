import { ObjectId } from 'mongodb';
import { requireApiSession } from '@/lib/auth/apiSession';
import { deleteOwned } from '@/lib/db/recipes';
import { getRecipe } from '@/lib/recipes';
import { serverError } from '@/lib/serverError';

type Context = { params: Promise<{ id: string }> };

/** A malformed id is the caller's mistake, so it's a 400 and not a 404. */
const invalidId = (id: string) =>
  Response.json({ error: `Invalid recipe id: ${id}` }, { status: 400 });

/** The same answer whether a recipe doesn't exist or isn't theirs, so it gives nothing away. */
const notFound = () =>
  Response.json({ error: 'Recipe not found' }, { status: 404 });

/** Returns a recipe that is public or belongs to the caller. */
export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) return invalidId(id);

  try {
    const recipe = await getRecipe(id);
    return recipe ? Response.json(recipe) : notFound();
  } catch (reason) {
    return serverError(reason);
  }
}

/** Deletes one of the caller's own recipes. */
export async function DELETE(request: Request, { params }: Context) {
  try {
    const session = await requireApiSession(request);
    if (session instanceof Response) return session;

    const { id } = await params;
    if (!ObjectId.isValid(id)) return invalidId(id);

    const deleted = await deleteOwned(new ObjectId(id), session.userId);
    return deleted ? new Response(null, { status: 204 }) : notFound();
  } catch (reason) {
    return serverError(reason);
  }
}

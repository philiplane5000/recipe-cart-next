import { ObjectId } from 'mongodb';
import { fetchById, deleteById } from '@/lib/db/recipes';

/**
 * A malformed id is the caller's mistake (400). Checked here, before the database
 * call, so the catch blocks below only ever see server failures (500) — otherwise
 * an outage would be reported as a bad id.
 */
const invalidId = (id: string) =>
  Response.json({ error: `Invalid recipe id: ${id}` }, { status: 400 });

/**
 * Returns a single recipe by its MongoDB document ID
 * @param _request
 * @param params
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) return invalidId(id);

  try {
    const recipe = await fetchById(id);

    if (!recipe) {
      return Response.json({ error: 'Recipe not found' }, { status: 404 });
    }

    return Response.json(recipe);
  } catch (reason) {
    const message =
      reason instanceof Error ? reason.message : 'Unexpected error';
    console.error(message);

    return Response.json({ error: message }, { status: 500 });
  }
}

/**
 * Deletes a single recipe by its MongoDB document ID
 * @param _request
 * @param params
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) return invalidId(id);

  try {
    const deleted = await deleteById(id);

    if (!deleted) {
      return Response.json({ error: 'Recipe not found' }, { status: 404 });
    }

    return new Response(null, { status: 204 });
  } catch (reason) {
    const message =
      reason instanceof Error ? reason.message : 'Unexpected error';
    console.error(message);

    return Response.json({ error: message }, { status: 500 });
  }
}

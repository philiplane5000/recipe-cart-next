/**
 * Describes a failure for the server log, in one line.
 *
 * Deliberately leaves out the rest of the error: MongoDB attaches the rejected
 * values to a validation failure, so printing it all would log what people typed.
 */
export function describeError(reason: unknown): string {
  return reason instanceof Error
    ? `${reason.name}: ${reason.message}`
    : 'Unknown error';
}

/**
 * Answers 500 for a failure the caller can't fix, keeping the details in the server
 * log. Driver messages name hosts and collections, which callers have no use for.
 */
export function serverError(reason: unknown): Response {
  console.error(describeError(reason));
  return Response.json(
    { error: 'Something went wrong. Please try again.' },
    { status: 500 },
  );
}

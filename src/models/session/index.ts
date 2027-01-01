import type { ObjectId } from 'mongodb';

const DAY = 24 * 60 * 60 * 1000;

/** How long a session lasts without being used, in milliseconds. */
export const IDLE_LIFETIME = 14 * DAY;

/** How long a session lasts after sign-in, however much it's used. */
export const ABSOLUTE_LIFETIME = 30 * DAY;

/** Someone being signed in, in one browser. */
export interface SessionDocument {
  /**
   * SHA-256 of the random ID in the cookie. Only the browser has the ID itself, so
   * nobody can sign in with what's stored here.
   */
  _id: string;
  userId: ObjectId;
  createdAt: Date;
  /** Moves forward as the session is used, but never past `absoluteExpiresAt`. */
  expiresAt: Date;
  absoluteExpiresAt: Date;
}

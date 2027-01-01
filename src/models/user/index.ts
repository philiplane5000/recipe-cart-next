import type { ObjectId } from 'mongodb';

export const USER_SCHEMA_VERSION = 1;

/** Who someone is to Cognito: the ID token's `iss` and `sub`. */
export interface UserIdentity {
  issuer: string;
  subject: string;
}

/**
 * Our own record of a person. It holds no email or name: Cognito keeps those, and
 * nothing in the app needs them yet.
 */
export interface UserDocument {
  /** The key every other collection refers to. */
  _id: ObjectId;
  identity: UserIdentity;
  /** `deleting` blocks new sign-ins while an account is being removed. */
  status: 'active' | 'deleting';
  schemaVersion: number;
  createdAt: Date;
}

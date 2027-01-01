# user-authentication Specification

## Purpose

Lets people sign up, sign in and sign out through Amazon Cognito, and keeps them signed in with a session of the app's own. Defines which parts of the app need a signed-in person, and what sign-in must never store, log or allow. It does not cover the `/api/recipes` routes, which don't check who is calling, or what a signed-in person may do to a particular recipe. `docs/authentication.md` explains the design and the reasons behind it.

## Requirements

### Requirement: The create page requires a signed-in person

The system SHALL show the create page at `/create` only to someone with a current session. Anyone else SHALL be sent to sign in, and returned to the create page afterwards. A session that has ended SHALL be treated as no session.

#### Scenario: Signed-out visitor opens the create page

- **WHEN** someone without a session opens `/create` and completes sign-in
- **THEN** they arrive at the create page, signed in

#### Scenario: Browser still holds the cookie of an ended session

- **WHEN** someone opens `/create` with a session cookie whose session has ended
- **THEN** they are sent to sign in, and the create page is not shown

#### Scenario: Public pages stay public

- **WHEN** someone without a session opens the home page or a recipe page
- **THEN** the page is shown without asking them to sign in

### Requirement: Saving from the create page checks the session again

The system SHALL check for a current session when the create form is submitted, whatever the page checked earlier. Without one, it SHALL NOT save the recipe and SHALL NOT redirect. A failed save SHALL keep what the person typed.

#### Scenario: Session ends while the form is being filled in

- **WHEN** someone submits the create form after their session has ended
- **THEN** no recipe is saved, a message with a sign-in link that opens in a new tab is shown, and the form still holds what they typed

#### Scenario: Database fails during a save

- **WHEN** the database cannot be reached while a recipe is being saved
- **THEN** the person is told the recipe couldn't be saved, is not told they are signed out, and the form still holds what they typed

### Requirement: Sign-in returns only to pages of this site

After sign-in, the system SHALL return the person to the page they started from if it is a page of this site. Any other destination, and any address under `/auth/`, SHALL be replaced by the home page.

#### Scenario: Signing in from a page

- **WHEN** someone presses "Sign in" in the header of a recipe page and completes sign-in
- **THEN** they return to that recipe page

#### Scenario: Link that names another site

- **WHEN** a sign-in is started with a return address of `https://evil.com`, `//evil.com` or `/\evil.com`
- **THEN** the person arrives at the home page after signing in

### Requirement: A sign-in completes only in the browser that started it

The system SHALL accept Cognito's response only if it belongs to a sign-in that the same browser started within the last 15 minutes, and only once every check on the ID token has passed. A sign-in that fails for any reason SHALL leave the person without a new session and show a page that lets them try again.

#### Scenario: Response from someone else's sign-in

- **WHEN** a browser opens a callback address that came from a sign-in started elsewhere
- **THEN** no session is created and the sign-in error page is shown

#### Scenario: Sign-in cancelled at Cognito

- **WHEN** Cognito sends the browser back with an error instead of a code
- **THEN** no session is created and the sign-in error page is shown

#### Scenario: Link loaded in the background

- **WHEN** the sign-in address is requested in the background rather than by a page visit
- **THEN** no sign-in is started, and one already under way in another tab can still be completed

### Requirement: Each sign-in starts a new session

The system SHALL create a new session at every sign-in and SHALL end the one the browser held before. It SHALL NOT sign in a session ID that the browser arrived with.

#### Scenario: Session ID planted before sign-in

- **WHEN** someone signs in from a browser that already holds a session ID chosen by another person
- **THEN** they get a different session ID, and the planted one is not signed in

### Requirement: Sessions end by themselves

A session SHALL end after 14 days without use, and 30 days after sign-in however much it is used. Use MAY be recorded only once a day, so an unused session can end up to a day early.

#### Scenario: Unused session

- **WHEN** a session has not been used for 14 days
- **THEN** its next request is treated as signed out

#### Scenario: Session in constant use

- **WHEN** 30 days have passed since sign-in
- **THEN** the session has ended, even if it was used that day

### Requirement: Signing out ends the session here and at Cognito

Signing out SHALL delete the browser's session, clear its session cookie and sign the browser out of Cognito, then show the home page. If one of these fails, the others SHALL still be attempted. The person's sessions in other browsers SHALL NOT be affected.

#### Scenario: Signing out on a shared computer

- **WHEN** someone signs out and "Sign in" is then pressed in the same browser
- **THEN** Cognito asks for credentials again

#### Scenario: Signed in elsewhere

- **WHEN** someone with sessions in two browsers signs out in one
- **THEN** they are still signed in in the other

#### Scenario: Request from another site

- **WHEN** a page on another site sends a sign-out request from a signed-in person's browser
- **THEN** the system responds with HTTP 403 and the person stays signed in

### Requirement: One user record per person

The system SHALL keep exactly one user record for each Cognito identity, meaning an issuer and subject together. It SHALL create the record at the first sign-in and reuse it afterwards. Someone whose record is marked as being deleted SHALL NOT be able to sign in.

#### Scenario: First sign-in arrives twice at once

- **WHEN** two first sign-ins for the same identity are handled at the same moment
- **THEN** one user record exists, and both sessions belong to it

#### Scenario: Account being deleted

- **WHEN** someone whose user record has the status `deleting` completes sign-in at Cognito
- **THEN** no session is created and the sign-in error page is shown

### Requirement: Credentials and personal details are not stored or logged

The system SHALL NOT store Cognito's tokens, and SHALL NOT store people's email addresses or names. It SHALL store session IDs only as hashes. It SHALL NOT write tokens, session IDs or email addresses to the log, including when a sign-in fails.

#### Scenario: After a successful sign-in

- **WHEN** someone has signed in
- **THEN** neither the database nor the log contains their email address, a token or the session ID that is in their cookie

### Requirement: An outage is not reported as being signed out

When a session cannot be looked up because something failed, anything that requires a signed-in person SHALL fail with an error and SHALL NOT treat them as signed out. The header SHALL then offer "Sign in", so that an outage of the lookup alone doesn't stop public pages from being shown.

#### Scenario: Database unavailable on a protected page

- **WHEN** someone with a session cookie opens `/create` while the database is unreachable
- **THEN** an error is shown, and they are not sent to sign in

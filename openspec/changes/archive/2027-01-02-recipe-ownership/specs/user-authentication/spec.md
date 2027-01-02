# Spec Delta

## MODIFIED Requirements

### Requirement: The create page requires a signed-in person

The system SHALL show the create page at `/create` only to someone with a current session. Anyone else SHALL be sent to sign in, and returned to the create page afterwards. A session that has ended SHALL be treated as no session.

#### Scenario: Signed-out visitor opens the create page

- **WHEN** someone without a session opens `/create` and completes sign-in
- **THEN** they arrive at the create page, signed in

#### Scenario: Browser still holds the cookie of an ended session

- **WHEN** someone opens `/create` with a session cookie whose session has ended
- **THEN** they are sent to sign in, and the create page is not shown

#### Scenario: Public pages stay public

- **WHEN** someone without a session opens the home page or the page of a public recipe
- **THEN** the page is shown without asking them to sign in

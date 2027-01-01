# Spec Delta

## MODIFIED Requirements

### Requirement: Recipe page is served at its id

The system SHALL serve a page for each stored recipe at `/recipes/{id}` to everyone who may see that recipe. `{id}` is the recipe's id as a 24-character hexadecimal string, the same form the home page's recipe links already use. Anyone may see a `public` recipe. Only its owner may see a `private` one, and everyone else SHALL get the same response as for an unknown id.

#### Scenario: Stored recipe

- **WHEN** a request is made for `/recipes/{id}` and `{id}` is the id of a stored `public` recipe
- **THEN** the system responds with HTTP 200 and that recipe's page

#### Scenario: Following a recipe link from the home page

- **WHEN** a user activates a recipe card, or the featured recipe's "View Full Recipe" link, on the home page
- **THEN** that recipe's page is shown, not a not-found page

#### Scenario: Private recipe

- **WHEN** the owner of a stored recipe whose visibility is `private` opens its page
- **THEN** the system responds with HTTP 200 and that recipe's page

#### Scenario: Someone else's private recipe

- **WHEN** anyone other than the owner, signed in or not, opens the page of a `private` recipe
- **THEN** the system responds with HTTP 404 and the not-found page, and neither the page nor its metadata contains the recipe's name or description

### Requirement: Load failures are errors, not "not found"

When a recipe cannot be loaded because something failed, such as the database being unreachable, the system SHALL respond with HTTP 500. It SHALL NOT respond with the not-found page or a 404 status, so an outage is never reported as a missing recipe. The same applies when the viewer's session has to be looked up to decide whether they may see the recipe, and that lookup fails.

#### Scenario: Database unavailable

- **WHEN** the database is unreachable and a request is made for `/recipes/{id}` with a well-formed id
- **THEN** the system responds with HTTP 500 and does not render the not-found page

#### Scenario: Session lookup fails for a private recipe

- **WHEN** the owner of a private recipe opens its page and only the session lookup fails
- **THEN** the system responds with HTTP 500 and does not render the not-found page

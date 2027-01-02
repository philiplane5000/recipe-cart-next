# recipe-access Specification

## Purpose

Defines who owns a recipe, how the owner chooses who can see it, and who can read, create or delete it. It applies to the site's pages and to the `/api/recipes` routes alike.

## Requirements

### Requirement: A saved recipe belongs to the person who saved it

The system SHALL record the signed-in person as the owner of every recipe they create, through the create form or the API. The owner SHALL come only from the session. An owner supplied in the request SHALL be ignored. The system SHALL NOT store a recipe without an owner.

#### Scenario: Saving with the create form

- **WHEN** a signed-in person saves a recipe with the create form
- **THEN** the stored recipe's owner is that person

#### Scenario: Caller names another owner

- **WHEN** a signed-in person sends `POST /api/recipes` with another person's ID as `contributorId`
- **THEN** the recipe is created, and its owner is the person who sent the request

#### Scenario: Recipe without an owner

- **WHEN** anything tries to store a recipe that has no owner
- **THEN** the database refuses it

### Requirement: The owner chooses who can see a recipe when creating it

The create form SHALL offer a choice between private and public, and private SHALL be selected to begin with. A recipe created without a choice SHALL be private. A failed save SHALL keep the choice that was made.

#### Scenario: Choice left alone

- **WHEN** someone saves a recipe without touching the choice
- **THEN** the recipe is stored as private

#### Scenario: Public chosen

- **WHEN** someone selects public and saves the recipe
- **THEN** the recipe is stored as public, and signed-out visitors can see it

#### Scenario: Value that is neither

- **WHEN** a request to save a recipe carries a visibility other than `private` or `public`
- **THEN** nothing is saved, and the answer names visibility as the problem

### Requirement: Saving shows the new recipe

After a recipe is saved with the create form, the system SHALL take the person to that recipe's page.

#### Scenario: Private recipe just saved

- **WHEN** someone saves a private recipe
- **THEN** they arrive at its page and can see it

### Requirement: Only the owner can see a private recipe

The system SHALL show a private recipe only to its owner. To anyone else, signed in or not, it SHALL respond exactly as it does for a recipe that doesn't exist. Public recipes SHALL be shown to everyone.

#### Scenario: Someone else asks the API for a private recipe

- **WHEN** someone who isn't the owner requests `GET /api/recipes/{id}` for a private recipe
- **THEN** the response is the same HTTP 404 and body as for an ID that no recipe has

#### Scenario: Owner asks the API for a private recipe

- **WHEN** the owner of a private recipe requests `GET /api/recipes/{id}` for it
- **THEN** the system responds with HTTP 200 and the recipe

### Requirement: Lists contain public recipes and the viewer's own

The home page and `GET /api/recipes` SHALL contain every public recipe and the viewer's own private ones, and no other private recipe. If the viewer's session can't be looked up, they SHALL contain only public recipes.

#### Scenario: Two people with private recipes

- **WHEN** Ann and Ben each have a private recipe, and Ann opens the home page
- **THEN** she sees the public recipes and her own private one, and nothing shows that Ben's exists

#### Scenario: Signed-out visitor

- **WHEN** someone without a session opens the home page
- **THEN** they see only public recipes

### Requirement: The featured recipe is public

The home page SHALL feature only a public recipe. When there are none, it SHALL show the viewer's recipes without a featured one.

#### Scenario: Only private recipes to show

- **WHEN** the only recipes a person can see are their own private ones
- **THEN** the home page lists them all and features none

### Requirement: The home page works with few recipes or none

When there are no recipes that the viewer can see, the home page SHALL show a welcome with a link to the create page, and SHALL NOT suggest that hidden recipes exist. When the only recipe is the featured one, it SHALL leave out the list and its count.

#### Scenario: Nothing to show

- **WHEN** someone who can't see any recipes opens the home page, whether or not other people have private ones
- **THEN** they see a welcome and a "Create a recipe" link

#### Scenario: Signed-out visitor follows the link

- **WHEN** a signed-out visitor follows "Create a recipe" and completes sign-in
- **THEN** they arrive at the create page

#### Scenario: One public recipe

- **WHEN** the only recipe a visitor can see is public
- **THEN** it is featured, and no empty list or "0 results" is shown

### Requirement: Private recipes are marked for their owner

Wherever the site shows an owner their own private recipe, it SHALL mark it as private, in a way that screen readers announce as well. Public recipes SHALL NOT be marked.

#### Scenario: Private recipe in the home page's list

- **WHEN** an owner's private recipe appears on the home page
- **THEN** its card shows "Private", and the card's link is announced with the recipe's name and that it is private

### Requirement: Creating and deleting through the API requires a signed-in person

`POST /api/recipes` and `DELETE /api/recipes/{id}` SHALL respond with HTTP 403 to a request that didn't come from this site, and otherwise with HTTP 401 to one without a current session. Both checks SHALL come before anything else about the request is judged, and neither response SHALL change any data.

#### Scenario: Request from another site

- **WHEN** a page on another site sends either request from a signed-in person's browser
- **THEN** the system responds with HTTP 403, and no recipe is created or deleted

#### Scenario: Signed out

- **WHEN** either request comes from this site without a current session, even with an invalid body or ID
- **THEN** the system responds with HTTP 401, and no recipe is created or deleted

#### Scenario: Database unavailable

- **WHEN** the session can't be looked up because the database is unreachable
- **THEN** the system responds with HTTP 500, not 401

### Requirement: Only the owner can delete a recipe

The system SHALL delete a recipe only when its owner asks. For anyone else who is signed in, it SHALL respond with HTTP 404, whether the recipe is public, private or doesn't exist.

#### Scenario: Owner deletes a recipe

- **WHEN** the owner sends `DELETE /api/recipes/{id}` for their recipe
- **THEN** the system responds with HTTP 204, and the recipe is gone

#### Scenario: Someone else tries to delete a recipe

- **WHEN** a signed-in person sends `DELETE /api/recipes/{id}` for another person's recipe
- **THEN** the system responds with HTTP 404, and the recipe is still stored

### Requirement: Responses don't reveal who owns a recipe

The system SHALL NOT include a recipe's owner ID in any page or API response.

#### Scenario: Reading a public recipe through the API

- **WHEN** anyone requests a recipe or the list of recipes from the API
- **THEN** no recipe in the response has a `contributorId`

# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `docs/authentication.md` §5 already decides who can do what, and that ownership is part of the database query, so that no separate check can be forgotten.
- The collection's `$jsonSchema` is the only validator. The two shaping functions, `toRecipeInput` and `normalizeRecipeBody`, never reject anything.
- `getSession()` throws if the lookup fails. `looksSignedIn()` treats a failure as signed out, and is only for choosing what to show.
- `contributorId` exists as an optional string that API callers can make up. No stored recipe has one, and only the local database exists.

## Goals / Non-Goals

**Goals:**

- One place decides which recipes a person can read, and every page and route uses it.
- The next change, editing, can reuse the form, the ownership query and the guard without reworking them.

**Non-Goals:**

- Roles, sharing, or more than one owner.
- Pagination or a new index. The home page already reads the whole collection.

## Decisions

### D1. `contributorId` becomes a required `ObjectId`

It holds `userId` from the session, which is our own ID and not Cognito's. The name stays, because the model, validator and docs already use it. The validator requires it, so MongoDB itself refuses a recipe without an owner, whichever code tries to store it.

`submit(recipe, contributorId)` takes the owner as a required second argument and sets it after the spread, like `createdAt`. `RecipeInput` omits `contributorId`, and `normalizeRecipeBody` drops it along with the other server-owned fields. Forgetting the owner is then a type error too.

_Alternative:_ keep it optional, so that seeded recipes can belong to nobody. Every query, test and rule would then need a case for recipes without an owner, only for development data.

### D2. Two reads, both filtered in the query

In `src/lib/db/recipes`:

- `listVisible(viewerId | null)` finds `{ $or: [{ visibility: 'public' }, { contributorId: viewerId }] }`, or only the first part when nobody is signed in.
- `fetchPublic(id)` and `fetchOwned(id, ownerId)` each find one recipe, with the condition in the filter.

All three leave `contributorId` out with a projection, and return a type without it. Nothing needs it: if a private recipe is visible, it's the viewer's own, so `visibility` alone decides the badge. `listAll` and `fetchById` go away, so there's no unfiltered read to call by mistake.

### D3. Look up the session only when a recipe isn't public

`getRecipe(id)`, used by the recipe page, its metadata and `GET /api/recipes/{id}`, does this:

```
id malformed?            -> null
fetchPublic(id)          -> found: return it
getSession()             -> throws on an outage, so the answer is 500
  no session             -> null
  session                -> fetchOwned(id, session.userId)
```

Public recipes don't depend on the session lookup, and an outage never looks like a missing recipe. The cost is a second query for private and unknown recipes. The function keeps React's `cache`, so the page and its metadata still share the work. It needs both the session and the database, so it lives outside `src/lib/db`, in `src/lib/recipes.ts`. The API route still answers `400` to a malformed ID before calling it.

_Alternative:_ look up the session first and use one query. That's simpler, but a failed session lookup would then take down public recipe pages, which the `user-authentication` spec rules out.

### D4. Lists fall back to public recipes if the session lookup fails

`looksSignedIn()` already has the handling for this. Its body moves to `viewerId()`, which returns the person's `userId` or null, and `looksSignedIn()` becomes `(await viewerId()) !== null`. The home page and `GET /api/recipes` pass `viewerId()` to `listVisible`. Like `looksSignedIn()`, it must not be used to protect anything, and its comment says so. It's safe here because the fallback shows less, not more.

### D5. One guard for API writes

`POST` and `DELETE` do the same things in the same order: `isSameOrigin()` or `403`, then `getSession()` or `401`, then everything else. A small helper in `src/lib/auth` does both and returns either the session or the response to send. Editing will use it if it ever gets an API route. `getSession()` runs inside the route's `try`, so an outage is a `500`.

`deleteById` becomes `deleteOwned(id, ownerId)`, with both in the filter. Nothing matched means `404`, whatever the reason.

_Alternative:_ remove `POST` and `DELETE`, because the site itself doesn't call them. They're documented, and Postman uses them, so they stay.

### D6. The form

The existing `RadioGroup` goes in the Details card, named `visibility`, with `defaultValue="private"` and a line under each option saying who can see the recipe. `readRecipeForm` reads it like any other field. `toRecipeInput` turns a missing value into `private` and passes anything else through for the validator to refuse.

`createRecipe` passes `session.userId` to `submit()` and redirects to `/recipes/<insertedId>`.

### D7. The badge

`Badge` gets a `private` variant, built from semantic colour tokens. `RecipeCard` and `RecipeHeader` show it when `visibility` is `private`. The card's link has an `aria-label` that replaces its content, so the label has to become "<name>, private".

### D8. Seeding is for local development

The script still replaces every recipe, so first it checks that every host in `MONGODB_URI` is this machine (`localhost`, `127.0.0.1` or `::1`), and stops otherwise. An Atlas `mongodb+srv://` address always fails that check. There's no flag to override it.

The recipes go to the earliest user in the local database. If there isn't one, the script deletes nothing and says to sign in once first. Owning the seeded recipes also makes them useful for trying out editing later.

_Alternative:_ delete the script. Every fresh database would then need recipes typed in before the home page's layout could be seen.

### D9. Postman

Requests that write need `Origin: {{base_url}}` and a `session` cookie copied from a signed-in browser. The environment file gets an empty `session_id` with a note to fill in only its current value, which Postman doesn't sync. The repo is public, and a session ID is as good as a password until it expires.

### D10. The empty home page

`src/app/page.tsx` has three parts, each shown only if there's something for it: the featured recipe, the list, and a welcome when there's neither. The welcome is an organism with a heading, a sentence and a link to `/create` that looks like the primary button. It's the same for everyone, because `/create` already sends signed-out people to sign in and back. It says "Create a recipe", not "the first recipe", which would be wrong when other people have private ones.

The link is a Next.js `<Link>` like the header's "Create", so it takes the sign-in route that already works.

## Risks / Trade-offs

- **[A new read forgets the filter]** → No unfiltered read is left to call (D2), and tests with two users cover the home page's query, the recipe page and both `GET` routes.
- **[Someone picks the wrong option and can't change it]** → The app isn't online, and the next change adds editing. It has to land before launch.
- **[Validator out of step with the code]** → An old validator refuses an `ObjectId` owner, so every save would fail. `npm run dev` reinstalls it, but not while recipes without an owner are stored, so the Migration Plan comes first.
- **[A recipe changes from private to public between the two queries in D3]** → The owner still sees it. Anyone else gets one `404`, and it's right on the next request.

## Migration Plan

The 11 local recipes have no owner, so `db:validator` refuses to install the new validator over them, and the old one refuses the new recipes. Do this once, after signing in to the app at least once:

1. `npm run db:validator -- --force` installs the new validator anyway.
2. `npm run seed` replaces the recipes with ones that have an owner.
3. `npm run db:validator` confirms that 0 recipes would fail.

Until then, `npm run dev` starts with a warning, and saving a recipe fails. To go back, revert the code and do the same.

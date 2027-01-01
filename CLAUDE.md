# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev          # Start dev server (port 3000)
npm run build        # Production build
npm run lint         # ESLint check
npm run format       # Prettier write (auto-sorts Tailwind classes)
npm run format:check # Prettier check without writing
npm run lint:api     # Redocly lint of the OpenAPI spec (postman/specs/)
npm test             # Vitest (needs the local MongoDB; uses its own `recipes_test` database)
```

**Local MongoDB** (required for API routes and tests):

```bash
docker compose up -d   # Start MongoDB 8 on port 27017
```

Set `MONGODB_URI` in `.env.local`:

```
MONGODB_URI="mongodb://recipe-admin:Gr33np3As@localhost:27017/?authSource=admin"
```

`.env` is committed and contains `MONGODB_APP_NAME`, `MONGODB_DB_NAME`, and Docker credentials. `.env.local` is gitignored and must be created locally. Signing in also needs `APP_URL` and the `COGNITO_*` values listed in `.env.local.example`.

## Architecture

**Stack**: Next.js 16 App Router · React 19 · TypeScript 7 (strict) · Tailwind CSS 4 · React Aria Components · MongoDB 8

`tsc` is TypeScript 7 (`@typescript/native`). The package named `typescript` is deliberately an alias for TypeScript 6, because `typescript-eslint` needs its compiler API; do not "upgrade" it to 7.

### Routing & Data

All routes live under `src/app/`. The default is Server Components; mark files `"use client"` only when required (event handlers, React Aria interactive components). Dynamic API params use the Next.js 15+ `Promise`-based pattern:

```typescript
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
}
```

The MongoDB connection (`src/lib/db/client/`) is one client per server process, kept on `globalThis` so that separately bundled routes and hot reloads share it. The `recipes` collection is typed against `RecipeDocument` in `src/models/recipe/`.

### Authentication

Sign-in uses Amazon Cognito's managed login and our own sessions in MongoDB. `docs/authentication.md` has the design and the remaining steps. The flow is `src/app/auth/login` → Cognito → `src/app/auth/callback`, and everything that talks to Cognito is in `src/lib/auth/oidc.ts`. Signing out is a POST to `src/app/auth/logout`.

To protect a page, call `requireUser()` from `src/lib/auth/session.ts` and add its path to `src/proxy.ts`, which is only a shortcut. Server Actions and Route Handlers each check `getSession()` themselves, because a page's check doesn't cover them. `looksSignedIn()` is only for choosing what to show. A Route Handler that changes something for a signed-in person must start with `requireApiSession()` from `src/lib/auth/apiSession.ts`, which also refuses requests from other sites. Next.js only does that for Server Actions.

Every recipe has an owner (`contributorId`, the session's `userId`), and private ones are only for their owner. Read recipes through `listVisible()` in `src/lib/db/recipes/` or `getRecipe()` in `src/lib/recipes.ts`, and put the owner in the query of anything that changes one. Never return `contributorId` to a page or API caller.

Never log an error from `openid-client`: it carries the ID token's contents, which can include an email address. Use `reasonCode()` and `logAuthEvent()` from `src/lib/auth/log.ts`.

### API Documentation

`postman/specs/recipe-cart-bff.yaml` (OpenAPI 3.1) is the hand-written contract for the BFF routes in `src/app/api/`, and the Postman collection in `postman/collections/Recipe Cart BFF/` exercises it. Any change to a route, the recipe model, normalisation, or validation must update both in the same change. `.claude/rules/api-spec-sync.md` has the full checklist and loads automatically when those paths are edited.

### UI Component System

Components follow strict **atomic design**: `src/ui/components/atoms/` → `molecules/` → `organisms/`. Atoms are the only place primitive HTML elements are used; molecules and organisms compose atoms only.

Style variants are defined with `tailwind-variants` in `src/ui/variants/`. Use the variant API rather than inline conditional class strings. `tailwind-merge` handles class conflicts at the call site.

**React Aria Components** is the default for any interactive element (buttons, inputs, dialogs, etc.) to get ARIA semantics and keyboard navigation for free.

RAC ships **unstyled** primitives — styling them ourselves is the intended usage, not a workaround. Import primitives from the `'react-aria-components'` barrel and style them with our `tv` variants + semantic tokens. Do **not** copy RAC's "starter kit" example files: their docs import from local helpers like `./Field`, `./Form`, and `./utils` (e.g. `composeTailwindRenderProps`, `focusRing`, `fieldBorderStyles`, a `Description` component), none of which are part of the npm package — they're sibling files in a template you'd have to copy wholesale, and they conflict with our token system. Equivalents here:

- `composeTailwindRenderProps` → `composeRenderProps` (real barrel export) + `tailwind-merge`.
- `Description` → RAC's `<Text slot="description">`.
- Drive variant state from RAC render-prop booleans (`isFocusVisible`, `isInvalid`, `isDisabled`, `isPending`, …) passed into a `tv`, as in `Button.tsx` / `TextField.tsx`. This is the default: it needs no Tailwind configuration and it is the only option for state RAC exposes solely as a render prop.
- The one exception is `pressed:`. There is **no** `tailwindcss-react-aria-components` plugin, but `src/app/globals.css` declares the variant by hand — `@custom-variant pressed (&[data-pressed]);` — so `pressed:` prefixes **do** work, and `Button.tsx` relies on them for its press states. Do not delete that declaration or those classes: Tailwind emits nothing for an undeclared variant, so every button would lose its press feedback with no build error.
- `data-*` prefixes (`data-hovered:`, `data-entering:`, …) work with no declaration, because Tailwind 4 generates them for any data attribute. `MobileMenu.tsx` relies on them for its slide. Only **bare** names like `pressed:` need a `@custom-variant` line, so `hovered:` does nothing. Prefer a render prop or the `data-*` form over adding declarations.

### Design System

All design tokens are defined as CSS custom properties in `src/app/globals.css` using Tailwind v4's `@theme` block.

**Color system** — use semantic tokens, not palette tokens directly:

| Token                                                            | Role                          |
| ---------------------------------------------------------------- | ----------------------------- |
| `--color-background`                                             | Page canvas                   |
| `--color-surface`                                                | Base surface                  |
| `--color-surface-raised`                                         | Cards / elevated surfaces     |
| `--color-text` / `--color-text-secondary` / `--color-text-muted` | Text hierarchy                |
| `--color-cta`                                                    | Primary call-to-action (teal) |
| `--color-error`                                                  | Destructive / error states    |

The palette (primary, secondary, tertiary, neutral, cream, coral) uses OKLCH values with 50–900 scales.

**Typography** uses a fluid scale with `clamp()` — classes `text-xs` through `text-h1` are defined in `@theme`. Headings default to `font-weight: 700`.

### Internationalisation

A `ClientProviders` wrapper in `src/app/provider.tsx` holds the I18n context. The root layout (`src/app/layout.tsx`) reads the `accept-language` header and sets `dir="rtl"` when appropriate.

### Generated Tooling — Do Not Edit by Hand

These files belong to their generators and are excluded from Prettier. Change them by regenerating, never by editing, or the next regeneration silently reverts the edit:

- `.claude/skills/redocly-*/` → `npx redocly skills --agent claude` (rerun after upgrading `@redocly/cli`)

The OpenSpec skills (`/openspec`, `/openspec-propose`, …) are not in this repo. They are installed once per machine:

```bash
npm i -g @fission-ai/openspec
openspec init --scope global --tools claude   # first time on a machine
openspec update                               # after upgrading the CLI
```

To change how OpenSpec behaves in this project, edit `openspec/config.yaml`, never the installed skills.

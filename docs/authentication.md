# Authentication and Authorization

**Status, 30 December 2026:** signing up, signing in, signing out and protecting a page all work
in development, with a real Cognito user pool. Steps 1 to 5 are built. Recipes don't have owners
yet, and nothing is deployed.

| If you want to                    | Read                                    |
| --------------------------------- | --------------------------------------- |
| See what's done and what's left   | [§8](#8-whats-done-and-whats-left)      |
| Require sign-in for something new | [Protecting things](#protecting-things) |
| Understand the flow               | [§4](#4-the-flow)                       |
| Fix a sign-in that fails          | [§9](#9-logging)                        |

What this says about AWS, Next.js and MongoDB comes from their current documentation and from
the library source, read on 29 and 30 December 2026. **Tested** marks behaviour I tried out, in
this app or in a throwaway one. §11 lists what still needs confirming.

---

## 1. Recommendation

**Build on Cognito, using the flow you proposed.** The design is correct, it suits this
app, and nothing else is substantially better for what you asked for. The current
standards guidance for browser apps
([RFC 10017](https://www.rfc-editor.org/rfc/rfc10017)) describes the same shape: the
server handles OAuth, and the browser only holds a session cookie. It strongly
recommends that shape for apps that handle personal data.

- **Plan:** Essentials. Managed login isn't included in Lite. Essentials is the
  default, and the first 10,000 monthly active users are free, with no end date.
- **Library:** [`openid-client`](https://github.com/panva/openid-client), a certified
  OpenID Connect client. Each step of the flow is a call you can read in our own code.
- **Client secret:** yes. Our server can keep one, so a stolen authorization code is
  useless without it. PKCE stays on as well.
- **Sessions:** our own, in MongoDB, as you sketched, but without storing Cognito's
  tokens (§3.1).

### What you give up by choosing Cognito

- **Some settings are permanent.** §2 lists them. They matter most for the production pool.
- **Leaving is hard.** Cognito doesn't export password hashes. Moving to another
  provider would mean asking every user to set a new password. Our own data stays
  portable, because it hangs off our own user ID.
- **No login on preview deployments,** if you ever use a host that creates them.
  Callback URLs must match exactly, so a different URL per branch can't sign in.
- **Limited page design.** The sign-in pages can only be styled in AWS's branding
  editor.

### Compared with the alternatives

| Option                            | What we'd gain                                                                          | What we'd lose                                                                                                                                    |
| --------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`openid-client`** (recommended) | Every step is visible, and it works with any OpenID Connect provider                    | We write and test the session layer ourselves                                                                                                     |
| Amplify Next.js adapter           | AWS maintains the sign-in, callback and sign-out routes                                 | Tokens live in browser cookies, not on our server. Server-side sign-in is still marked experimental. The flow is hidden in the library            |
| Auth.js                           | A built-in Cognito provider and many examples                                           | It's now run by the Better Auth team, who recommend Better Auth for new projects. Version 5 is still in beta                                      |
| Better Auth                       | Quick to set up, with sessions included                                                 | Every user record must have an email, which breaks your PII rule. Its MongoDB adapter doesn't support our driver version (8) yet                  |
| Clerk, instead of Cognito         | Probably the fastest route to working login in Next.js. Free for the first 50,000 users | The flow and the session belong to Clerk, so there's little to see or learn. MFA needs a paid plan, and free-plan sessions always last seven days |

If the only goal were shipping login quickly, I'd choose Clerk or Better Auth. You want
to see every step and learn Cognito, and S3 comes next, so Cognito is the better fit.

---

## 2. Decisions

"Permanent" means permanent for that user pool. The development pool is disposable: if
we get something wrong there, we delete it and start again. These matter for production.

**Agreed:**

| Decision                            | Choice                                                                            | Can it change later?                                            |
| ----------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Keep Cognito's tokens after login?  | No (§3.1)                                                                         | Yes, it can be added on its own                                 |
| What people sign in with            | Email only                                                                        | **No, permanent**                                               |
| What people must provide at sign-up | Email only                                                                        | **No, permanent**                                               |
| Are sign-in names case-sensitive?   | No, so `Ann@…` and `ann@…` are the same person                                    | **No, permanent**                                               |
| AWS Region                          | Development in Oregon (`us-west-2`), production in N. Virginia (`us-east-1`) (§7) | **No, permanent** for a user pool                               |
| Hosting                             | One EC2 server behind CloudFront, with no load balancer (§7)                      | Yes. Needed by step 8                                           |
| Production deployment               | Only once it's automated, with Terraform or CI/CD (§7)                            | Yes                                                             |
| Production database                 | Paid MongoDB Atlas                                                                | Yes                                                             |
| Domain names                        | Subdomains of a domain we own (§7)                                                | Yes, until people register passkeys, which are tied to the name |

**Still to decide, before production:**

| Decision                         | I recommend                                                                                                                  | Can it change later?                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Database for the online dev site | Atlas's free tier. Running MongoDB on EC2 works too, but its updates and backups would be your job                           | Yes                                                                   |
| Tool that sets up production     | Terraform, if it can set the issuer format. Otherwise AWS CDK (§7)                                                           | Yes, with some work                                                   |
| Issuer format in production      | "Updated", as AWS recommends (§3.4). The development pool keeps the Console's default, which is fine because it's disposable | Technically yes, but it would break every account. Treat as permanent |

---

## 3. Corrections to the brief

### 3.1 We don't need to store Cognito's tokens

After login, nothing in the app uses them. The ID token has told us who the user is, and
image uploads will be signed by our server's own AWS role, not by the user's token (§6).
Storing the refresh token would mean keeping a 30-day credential, managing an encryption
key, and handling concurrent refreshes. In return we'd find out, at the next refresh,
that someone had been disabled or deleted in Cognito.

So we throw the tokens away once login has finished. Our own session is then
the only one that counts, and deleting it ends someone's access at once.

**The cost:** disabling a user in the Cognito Console stops new logins, but it doesn't end
a session they already have in our app. That session lasts until it expires or we delete
it.

If you change your mind, §4 has the refresh diagram and §5 the extra fields. They can be
added later without changing the rest.

### 3.2 `openid-client` doesn't check the token's signature unless told to

**Tested:** with default settings it accepted an ID token signed with the wrong key. The
OpenID Connect standard allows this, because the token comes straight from Cognito over
an encrypted connection. You asked for the check, so we turn on
`enableNonRepudiationChecks`. The same forged token is then rejected, and a test makes
sure it stays that way.

### 3.3 `aws-jwt-verify` isn't needed yet

With that setting on, `openid-client` does every check on your list except `token_use`.
**Tested:** it accepted a token marked as an access token, so we add that comparison
ourselves. It's one line. A separate verifier becomes useful when something sends us
tokens directly, such as a mobile app calling our API.

### 3.4 The issuer you store can change

Storing `sub` with the issuer is right, but Cognito now has two issuer formats for the
same pool, and a pool can be switched between them. After a switch, every returning user
would look like a new one. Production gets the "updated" format before the first person signs
up, and never switches.

**Tested:** `openid-client` rejects a token whose issuer doesn't match, so an accidental
switch would stop logins visibly instead of quietly creating duplicate accounts.

### 3.5 Redirecting from `proxy.ts` has two traps

**Tested** with a Next.js 16.5.3 production build in Chrome:

- **Prefetching starts logins.** Next fetches links in advance, so a page that only
  _shows_ a link to `/create` would call our login route and overwrite the login cookie. A
  login half-finished in another tab would then fail. The login route must only react to
  real page visits (`Sec-Fetch-Dest: document`) and answer anything else with an empty
  `204`. Next then falls back to a normal page visit, and login works.
- **Redirecting a form submission loses the form.** If the session cookie is gone when
  someone submits a recipe, redirecting that request shows "This page couldn't load" and
  the recipe is lost. So `proxy.ts` only redirects `GET` requests, and the Server Action
  reports the expired session itself.

### 3.6 Smaller corrections

- **TTL index:** good for cleaning up, but MongoDB doesn't promise when it runs. Every
  session lookup must check the expiry date too.
- **`SameSite`:** it has to be `Lax`. With `Strict`, the browser wouldn't send our login
  cookie when Cognito redirects back.
- **`Secure` on localhost:** Safari has long rejected `Secure` cookies on
  `http://localhost`. The code decides from the app's own URL, so local login works in every
  browser and production always gets `Secure`.
- **Encrypting PII:** there's nothing to encrypt at first. We ask Cognito for `openid`
  only and turn off the app's access to the email, so we never receive it. If a feature
  needs it later, use MongoDB's client-side field-level encryption, which also works on
  the free Community edition.
- **Optional MFA:** managed login only offers to set up MFA when it's _required_. If it's
  optional, we'd have to build the set-up screens. I'd launch without it and add passkeys
  next, which managed login does handle.
- **Identity Pools:** not needed (§6).

---

## 4. The flow

### Login

```mermaid
sequenceDiagram
    autonumber
    actor B as Browser
    participant P as proxy.ts
    participant A as Our server
    participant C as Cognito
    participant M as MongoDB

    B->>P: GET /create
    Note over P: No session cookie
    P-->>B: Redirect to /auth/login?returnTo=/create
    B->>A: GET /auth/login?returnTo=/create
    Note over A: Check returnTo stays on our site<br/>Create state, nonce<br/>and code_verifier
    A-->>B: Set the login cookie, redirect to /oauth2/authorize
    B->>C: GET /oauth2/authorize (state, nonce, code_challenge)
    Note over B,C: Managed login: sign up, sign in or reset a password
    C-->>B: Redirect to /auth/callback with code and state
    B->>A: GET /auth/callback, with the login cookie
    A->>C: POST /oauth2/token (code, code_verifier, client secret)
    C-->>A: ID, access and refresh tokens
    Note over A: Run every check in section 5<br/>then discard the tokens
    A->>M: Create the user if new (issuer + sub)
    M-->>A: Our own user _id
    A->>M: Delete any old session, store the new one (hashed ID)
    A-->>B: Set the session cookie, clear the login cookie, redirect to /create
    B->>A: GET /create, with the session cookie
    A->>M: Find a session with this hash that hasn't expired
    A-->>B: The create page
```

### What `state`, `nonce` and `code_verifier` each prove

The same sign-in, following only these three values. `startLogin` and `finishLogin` are in
`src/lib/auth/oidc.ts`.

```mermaid
sequenceDiagram
    autonumber
    actor B as Browser
    participant A as Our server
    participant C as Cognito

    Note over A: startLogin<br/>Generate random state,<br/>nonce, code_verifier<br/>code_challenge =<br/>hash of code_verifier
    A-->>B: Login cookie: state, nonce, code_verifier<br/>Redirect URL: state, nonce, code_challenge
    B->>C: GET /oauth2/authorize<br/>state, nonce, code_challenge
    Note over C: The person signs in<br/>Keep nonce and<br/>code_challenge<br/>with the code
    C-->>B: Redirect to our callback<br/>code, state
    B->>A: GET /auth/callback<br/>URL: code, state<br/>Login cookie: state, nonce, code_verifier
    Note over A: finishLogin, check 1<br/>state in URL =<br/>state in cookie?
    A->>C: POST /oauth2/token (server to server)<br/>code, code_verifier, client secret
    Note over C: Check 2<br/>hash of code_verifier<br/>= code_challenge?
    C-->>A: ID token, with nonce inside
    Note over A: finishLogin, check 3<br/>Signature, issuer,<br/>audience, expiry valid?<br/>nonce in ID token =<br/>nonce in cookie?
    A-->>B: Set the session cookie<br/>Clear the login cookie
```

The hash is `base64url(SHA-256(code_verifier))`. If any check fails, the sign-in stops
and the browser goes to the error page.

| Value           | Checked by | Proves                                                   | Hashed?                                      |
| --------------- | ---------- | -------------------------------------------------------- | -------------------------------------------- |
| `state`         | Our server | The browser coming back is the one we sent               | No                                           |
| `code_verifier` | Cognito    | The code is being used by whoever started this sign-in   | Yes. Cognito sees only the hash until step 5 |
| `nonce`         | Our server | The ID token was issued for this sign-in, and not reused | No                                           |

### Staying signed in

With no Cognito tokens to refresh, "refresh" means extending our own session. Two requests
doing this at once is harmless, because both write the same kind of date.

```mermaid
sequenceDiagram
    autonumber
    actor B as Browser
    participant A as Our server
    participant M as MongoDB

    B->>A: Any request, with the session cookie
    A->>M: Find a session with this hash that hasn't expired
    alt Found
        M-->>A: Session and user _id
        opt Last extended more than a day ago
            A->>M: Expire 14 days from now, never past day 30
        end
        A-->>B: The page
    else Missing or expired
        A-->>B: Page: redirect to login. Form: an error message. API (step 6): 401
    end
```

### Logout

```mermaid
sequenceDiagram
    autonumber
    actor B as Browser
    participant A as Our server
    participant M as MongoDB
    participant C as Cognito

    B->>A: POST /auth/logout (a form button)
    Note over A: Check the request<br/>came from our own site
    A->>M: Delete the session
    opt Only if we store tokens
        A->>C: POST /oauth2/revoke
    end
    A-->>B: Clear the session cookie, redirect to Cognito /logout
    B->>C: GET /logout (client_id, logout_uri)
    Note over C: Clear Cognito's own<br/>sign-in cookie
    C-->>B: Redirect to our home page
```

The trip to Cognito matters on shared computers. Cognito keeps its own sign-in cookie for
an hour, so without that step the next person to press "Sign in" would land straight back
in the account.

### Token refresh, if you ever store tokens

```mermaid
sequenceDiagram
    autonumber
    participant R1 as Request 1
    participant R2 as Request 2
    participant M as MongoDB
    participant C as Cognito

    Note over R1,R2: Both arrive when<br/>a refresh is due
    R1->>M: Claim the refresh (one atomic update)
    M-->>R1: Claimed for 30 seconds
    R2->>M: Claim the refresh
    M-->>R2: Already claimed
    Note over R2: Carries on. Our session<br/>is still valid
    R1->>C: POST /oauth2/token (refresh_token)
    alt Success
        C-->>R1: New tokens, including a new refresh token
        R1->>M: Store it encrypted, set the next refresh, release the claim
    else invalid_grant
        C-->>R1: Disabled, deleted or revoked
        R1->>M: Delete the session, so the user must sign in again
    else Timeout or server error
        R1->>M: Keep the session and try again in 5 minutes
    end
```

Only one request at a time calls Cognito, and the others don't wait for it. If the server
crashes halfway, the claim runs out after 30 seconds. Cognito accepts the old refresh
token for up to 60 seconds after replacing it, so another request can still recover.

---

## 5. Design details

### Cookies

| Cookie           | Contains                                             | Lasts                                  |
| ---------------- | ---------------------------------------------------- | -------------------------------------- |
| `__Host-session` | A random session ID and nothing else                 | 30 days                                |
| `__Host-login`   | `state`, `nonce`, `code_verifier`, page to return to | 15 minutes, or until the callback runs |

Both are `HttpOnly`, `SameSite=Lax` and `Secure`. The `__Host-` prefix stops a subdomain
from planting a cookie on us. On `http://localhost` the code drops the prefix and `Secure`,
because browsers don't handle them reliably there.

### The `sessions` collection

MongoDB is the right place for sessions. The alternative, an encrypted cookie with no
database record, saves one indexed read per request, but we couldn't end a session early. A
separate store such as Redis would add a service this app doesn't need.

```ts
interface SessionDocument {
  _id: string; // SHA-256 of the random ID in the cookie
  userId: ObjectId; // users._id
  createdAt: Date;
  expiresAt: Date; // 14 days after last use, never past absoluteExpiresAt
  absoluteExpiresAt: Date; // 30 days after login
}
```

| Index                  | Purpose                                                                 |
| ---------------------- | ----------------------------------------------------------------------- |
| `{ expiresAt: 1 }` TTL | Deletes expired sessions (`expireAfterSeconds: 0`)                      |
| `{ userId: 1 }`        | Finds all of a user's sessions, to sign out everywhere. Added in step 8 |

- The ID is 32 random bytes from Node's `crypto`. If the database leaks, the hashes can't
  be used to sign in.
- Every login creates a new session and deletes the one the browser arrived with, so an ID
  planted before login is worthless.
- The 14 and 30 days are constants you can change, in `src/models/session/index.ts`. NIST suggests signing in again at least
  every 30 days for low-risk apps like this one.

**If you store tokens**, add `refreshTokenEnc`, `refreshAfter` and `refreshLeaseUntil`.
`jose` does the encryption (JWE with AES-256-GCM) and records which key was used, so the
key can be replaced without signing everyone out.

### The `users` collection

```ts
interface UserDocument {
  _id: ObjectId; // the key every other collection refers to
  identity: { issuer: string; subject: string }; // Cognito's iss and sub
  status: 'active' | 'deleting';
  schemaVersion: number;
  createdAt: Date;
}
```

It has one unique index, on `identity.issuer` and `identity.subject` together. There is no
email or name. If you want a public name on recipes later, let people choose a display
name.

**Create the record at login, not with a Post Confirmation Lambda.** The Lambda has five
seconds to answer, may run twice, doesn't run for users you create in the Console, and
would need its own MongoDB connection. An upsert at login repairs itself: if the record is
missing, the next login creates it. With the unique index, two simultaneous first logins
still produce one user.

### Checks at the callback

| Check                                    | What it stops                                       | Who does it                      |
| ---------------------------------------- | --------------------------------------------------- | -------------------------------- |
| `state` matches the login cookie         | Someone else's login being finished in your browser | `openid-client`                  |
| `code_verifier` and client secret        | A stolen code being used                            | Cognito                          |
| Signature, using the pool's public keys  | Forged tokens                                       | `openid-client`, turned on by us |
| Issuer, audience (our client ID), expiry | Tokens from another pool or app, and old ones       | `openid-client`                  |
| `nonce` matches the login cookie         | An old ID token being replayed                      | `openid-client`                  |
| `token_use` is `id`                      | An access token posing as an ID token               | Our own code                     |

### Protecting things

| To protect                                   | Do this                                                                                                                                                   | Example                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| A page                                       | Start it with `await requireUser('/its-path')`, and add the path to `matcher` in `src/proxy.ts`                                                           | `src/app/create/page.tsx`   |
| A Server Action                              | Call `getSession()`. If it returns null, return an error and don't redirect, so the form keeps what was typed                                             | `src/app/create/actions.ts` |
| A Route Handler, such as those under `/api/` | If it changes anything, call `isSameOrigin(request)` first and answer `403` if that's false. Then call `getSession()` and answer `401` if it returns null | Comes with step 6           |

**Each one has to check for itself.** A page's check doesn't cover its Server Action, because
anyone can call that directly.

`requireUser()` and `getSession()` both give you `userId`, our own ID for the person. Store that on
anything they own.

`src/proxy.ts` is only a shortcut. It redirects people who have no session cookie before the page
does any work, but it can't tell whether a cookie is still good.

The check doesn't go in `layout.tsx`, because Next doesn't re-run layouts on every navigation. The
header does look the session up, with `looksSignedIn()`, but only to choose between "Sign in" and
"Sign out".

### Who can do what to a recipe

This is the design for step 6. Today, only the create form needs sign-in.

| Action           | Signed out      | Signed in, not the owner | Owner |
| ---------------- | --------------- | ------------------------ | ----- |
| Read, if public  | Yes             | Yes                      | Yes   |
| Read, if private | `404`           | `404`                    | Yes   |
| Create           | Login, or `401` | Yes, and becomes owner   | n/a   |
| Change or delete | `401`           | `404`                    | Yes   |

Ownership is part of the database query itself (`{ _id, contributorId: userId }`), so
there's no separate check to forget. The answer is `404` instead of `403`, so nobody can
find out that a private recipe exists.

### Requests from other sites (CSRF)

`SameSite=Lax` already blocks most of these. It treats every address on our domain as one
site, though, so it doesn't cover anything else hosted there. Next also compares `Origin` with the
host for Server Actions, but **Route Handlers have no built-in protection**. Ours share one guard:
`Sec-Fetch-Site` must be `same-origin`. If a browser doesn't send that header, `Origin`
must match our URL. If both are missing, the request gets a `403`.

That guard is `isSameOrigin()`, and only `/auth/logout` uses it so far. Once the `/api/` routes do,
in step 6, Postman will need to send an `Origin` header.

### Deleting an account

This is the design for step 8.

1. Ask the user to sign in again, so an unlocked laptop isn't enough.
2. Mark the record `deleting`, which blocks new logins.
3. Delete all their sessions.
4. Delete the Cognito user by `sub`. No email is needed.
5. Delete their recipes, and later their images. I've assumed this includes public ones.
6. Delete the user record.

Every step is safe to repeat, so a script can pick up any record still marked `deleting`.

### Keeping the two stores in sync

They share one fact, the identity key. Email changes and password resets stay inside
Cognito and need no syncing. Only deletion can drift: Cognito has no trigger for deleted
users, so someone you delete in the Console keeps their record here. A small script can
list those.

---

## 6. Image uploads, designed for but not built

**Confirmed:** this supports S3 presigned uploads issued by our server, and **Identity
Pools aren't needed**. They exist to give the _browser_ its own AWS credentials. Here our
server checks the session, chooses the file's key and signs a short-lived upload with its
own IAM role.

- Use a presigned **POST** instead of a PUT. Its policy can limit the file size.
- The server chooses the key, for example `uploads/<userId>/<random>`. Uploading to an
  existing key replaces that file, so the browser must never choose it.
- Anyone holding the URL can use it until it expires, so keep that to a few minutes.
- `RecipeImage` already has a `{ source: 'upload', key }` form, so the model is ready.

---

## 7. AWS set-up

### Settings that matter

| Setting                             | Value                               | Why                                                                                                              | Change later?                       |
| ----------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Sign-in option                      | Email                               | No separate username to forget                                                                                   | **No**                              |
| Required attributes                 | Email                               | Collects the least personal data                                                                                 | **No**                              |
| Case-sensitive sign-in              | Off                                 | Avoids duplicate accounts. The Console defaults to off, but **CDK defaults to on**                               | **No**                              |
| Client secret                       | Yes ("Traditional web application") | See §1                                                                                                           | **No**, but we can add a new client |
| Custom attributes                   | None                                | They can never be deleted                                                                                        | **Adding is one-way**               |
| SMS                                 | Leave off                           | Costs money per message                                                                                          | **Turning on is one-way**           |
| Issuer format                       | Updated                             | See §3.4                                                                                                         | Treat as permanent                  |
| Feature plan                        | Essentials                          | Needed for managed login                                                                                         | Yes                                 |
| Deletion protection                 | On                                  | Prevents deleting the pool by accident                                                                           | Yes                                 |
| Store secret in AWS Secrets Manager | **Off**                             | The Console turns it on. It costs $0.40 a month and changes the secret every 7 days, which breaks a copied value | Yes                                 |
| OAuth grant and scope               | Authorization code, `openid`        | The minimum we need                                                                                              | Yes                                 |
| Attributes the app can read         | Remove `email`                      | With only `openid`, the ID token includes every attribute the app can read                                       | Yes                                 |
| Prevent user existence errors       | On                                  | The sign-in page won't reveal who has an account                                                                 | Yes                                 |
| Refresh token lifetime              | 60 minutes, the minimum             | We throw it away. Use 30 days with rotation if you store tokens                                                  | Yes                                 |
| MFA                                 | Off at first                        | See §3.6                                                                                                         | Yes                                 |

Development and production get separate pools. Only the first column exists so far:

|              | Your machine                          | Online dev site                                 | Production                                  |
| ------------ | ------------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| Callback URL | `http://localhost:3000/auth/callback` | `https://recipes-dev.example.com/auth/callback` | `https://recipes.example.com/auth/callback` |
| Sign-out URL | `http://localhost:3000/`              | `https://recipes-dev.example.com/`              | `https://recipes.example.com/`              |
| Sign-in page | A free Cognito address                | `auth-dev.example.com`                          | `auth.example.com`                          |
| Email        | Cognito's sender, 50 a day            | The same                                        | Amazon SES, from `recipes.example.com`      |

`example.com` stands for the real domain, because this repo is public. Two rules shaped the names:
a sign-in address can belong to only one user pool, so development and production each need their
own, and the name one level up must have an `A` record.

The development pool serves both your machine and the online dev site. When that site exists,
add its callback and sign-out URLs to the same app client. They must use HTTPS, because Cognito
accepts plain HTTP only for `localhost`.

### Region

**Development in Oregon (`us-west-2`), production in N. Virginia (`us-east-1`).** Each one
keeps its user pool, server, email, image storage and Atlas database together in its own Region.

- **Oregon** is closest to the people testing the app.
- **Virginia** is closer to Europe: a round trip takes 69 to 112 ms, against 125 to 156 ms to
  Oregon. AWS's prices for everything in this plan are the same in both.
- **Virginia has more outages.** Five of the six major ones AWS has written up since 2020 were
  there, and none were in Oregon. We accept that for now.
- Of the four US Regions Atlas lists, only these two have its free and Flex tiers.

Wherever the rest lives, the certificates for CloudFront and the sign-in domain have to be
created in N. Virginia.

### Hosting

**One EC2 server running nginx and Next.js, with CloudFront in front.** That's the set-up you
described, without the load balancer.

```mermaid
flowchart LR
    B([Browser]) -->|HTTPS| CF["CloudFront<br/>caches static files only"]
    B -->|sign-in pages| CG["Cognito"]
    CF -->|HTTPS| N
    subgraph EC2["One EC2 server"]
        N["nginx"] --> A["Next.js"]
    end
    A --> DB[("MongoDB Atlas")]
    A -->|swaps the code for tokens| CG
```

- **Building on the server works. Tested:** in an Amazon Linux container limited to two CPUs
  and 1.4 GB, the build peaked at about 0.6 GB. The running app used under 0.2 GB. A
  `t4g.small` has 2 GB. Build each release in its own folder and switch over only when it
  succeeds, so a failed build never takes the site down.
- **Connect the database first.** The home page reads MongoDB during the build, so a build
  that can't reach one waits 30 seconds.
- **CloudFront** gives visitors HTTPS and a firewall, and caches static files and images. **It
  must never cache pages or API responses**, because they differ for each user.
- **nginx** holds the certificate for the link from CloudFront and passes on the original
  `Host` header. Without that header, Next rejects Server Actions.
- **Nobody should be able to skip CloudFront.** The server's firewall admits only CloudFront's
  addresses. Other AWS customers share those, so nginx also checks a secret header that only
  our CloudFront adds.
- **No SSH port and no AWS keys.** Session Manager opens a terminal from the Console, and the
  server's IAM role supplies its permissions.
- **Atlas** accepts connections only from the server's fixed address.
- **No load balancer yet.** It shares traffic between servers, and there's only one. Add it
  with the second server. Sessions live in MongoDB, so login won't need to change.

The weak spot is having one server: if it fails, the site is down until we restart or rebuild
it.

| Each month, in either Region   | Price                                                         |
| ------------------------------ | ------------------------------------------------------------- |
| Server (`t4g.small`)           | $12.26. AWS's trial makes it free until the end of 2027       |
| 20 GB disk and a fixed address | $5.25                                                         |
| CloudFront, Free plan          | $0 for up to 1 million requests and 100 GB                    |
| MongoDB Atlas                  | Free tier $0, Flex $8 to $30, M10 from $57 (Virginia's price) |
| _Left out:_ load balancer      | About $24                                                     |

Start production on Flex, which takes daily backups. Move to M10 when you need private
networking or want to restore to an exact moment.

**Amplify is the simpler choice if you don't want to look after a server.** It builds and
deploys on every push, and login works the same way there. It isn't my pick because:

- AWS released the current version on 30 November 2026, so it has little track record.
- Atlas would have to accept connections from any address. Getting a fixed one takes the Pro
  plan and a NAT gateway, about $57 a month together.
- On its free plan, the site stops once it has used five hours of processor time in a month.
  Builds count towards that.
- It hides the server, nginx and the network, which you planned to set up yourself.

### Cost of login

| Item                          | Price                                                      |
| ----------------------------- | ---------------------------------------------------------- |
| Cognito Essentials            | Free to 10,000 monthly active users, then $0.015 each      |
| Amazon SES                    | $0.10 to $0.16 per 1,000 emails, depending on the SES plan |
| Custom domain and certificate | No extra charge from Cognito or for the certificate        |
| DNS in Route 53, if used      | $0.50 a month                                              |
| Budget alert                  | Free                                                       |

At hobby scale that's close to nothing. The main risk is a flood of fake sign-ups, which
send emails and count as active users. A budget alert would catch that.

### Infrastructure as code

The development pool was made by hand, because learning the Console is one of your goals.
Production should be defined in code, in a separate `infra/` package. This table uses AWS CDK
(TypeScript). Terraform would work too, but check first that it can set the issuer format, which
is a new setting. Choose one before step 9. CI/CD then runs it on each release. Compare
the two with `aws cognito-idp describe-user-pool`.

| Resource          | CDK construct                               | Settings to get right                                                                                      |
| ----------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| User pool         | `UserPool`                                  | `signInCaseSensitive: false`, `deletionProtection: true`, `removalPolicy: RETAIN`, issuer format `UPDATED` |
| App client        | `UserPoolClient`                            | `generateSecret: true`, `preventUserExistenceErrors: true`, code grant only, exact URLs                    |
| Sign-in domain    | `UserPoolDomain`                            | Newer managed login, with a certificate in `us-east-1`                                                     |
| Sign-in page look | `CfnManagedLoginBranding`                   | Without a style, managed login pages don't work                                                            |
| Email             | SES `EmailIdentity`                         | Your domain, verified                                                                                      |
| App permissions   | IAM `Role`                                  | `cognito-idp:AdminDeleteUser` on this pool only. S3 uploads later                                          |
| Hosting           | `Instance`, `SecurityGroup`, `Distribution` | Only CloudFront can reach the server. Only static files and images are cached                              |

Tests will check the permanent settings, because CDK's defaults differ from the Console's.
Once CDK manages a pool, don't edit that pool in the Console: an update resets any setting
it doesn't mention.

### Environment variables

| Name                    | Secret? | Notes                                                                                                                                          |
| ----------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`               | No      | `http://localhost:3000` locally                                                                                                                |
| `COGNITO_ISSUER`        | No      | `https://cognito-idp.<region>.amazonaws.com/<pool-id>` for the development pool. The "updated" format starts with `issuer-cognito-idp` instead |
| `COGNITO_CLIENT_ID`     | No      | Copied from the Console in stage 1                                                                                                             |
| `COGNITO_CLIENT_SECRET` | **Yes** | `.env.local` on your machine, AWS Parameter Store for the server. Never `.env`, which is committed                                             |
| `AWS_REGION`            | No      | From step 8. The server's role supplies the permissions, so there are no access keys                                                           |
| `TOKEN_ENCRYPTION_KEYS` | **Yes** | Only if you store tokens                                                                                                                       |

### Console stages

Secrets go straight into `.env.local`, never into a chat.

- [ ] **Stage 0. AWS account.** Tracked privately, because this repo is public.
- [x] **Stage 1. Development pool.** Created in Oregon.
- [x] **Stage 2. App client.** It has a secret, and allows only the code grant and `openid`.
- [x] **Stage 3. Sign-in pages.** On Cognito's own free address.
- [ ] **Stage 4. Email.** Verify your domain in SES and ask to leave its sandbox, which AWS aims to
      answer in 96 hours. Costs cents. _Done when_ a test email arrives.
- [ ] **Stage 5. App permissions,** for step 8. The IAM role that lets the app delete a user. Free.
      _Done when_ deleting a test user works and anything else fails.
- [ ] **Stage 6. Production.** Deploy the pool, server and CloudFront from code, then add the domain.
      The tables above have the costs. _Done when_ a full sign-up works on the real domain.

**Use a regular AWS account.** AWS now has a second, simpler kind of sign-up. It picks the
Region for you, which is Ohio for a US address, and leaves out the firewall that CloudFront's
Free plan needs. Switching one of those accounts to a regular one can't be undone. To open a
regular one, use the sign-up AWS calls "advanced".

**New accounts start on a Free plan.** It can't be charged, but it ends after six months, or
sooner if its credits run out. AWS then suspends the account, and 90 days later deletes
everything in it. Stay on it while we develop, then upgrade before production, because
CloudFront's Free plan needs the Paid one. **Upgrading can't be undone.** Creating an AWS
Organization, which IAM Identity Center does when you use it to sign in to your account, also
upgrades it.

---

## 8. What's done and what's left

`[x]` is built and tested. `[ ]` hasn't been started.

### Done: login in development

- [x] **Step 1. Groundwork**
  - [x] One MongoDB client per server process. Production used to open a new one on every call
  - [x] No raw error messages in API answers
  - [x] `Accept-Language: *`, which Node's `fetch` sends by default, no longer breaks every page
  - [x] Vitest
- [x] **Step 2. Users and sessions in MongoDB**
  - [x] A user is created the first time they sign in. 20 first sign-ins at once still make one user
  - [x] Sessions can be created, found, extended and ended. Only a hash of the ID is stored
  - [x] The app creates its own indexes, so no database can be used without them
- [x] **Step 3. Login**
  - [x] `/auth/login`, `/auth/callback` and an error page
  - [x] Every check in §5, so forged and expired tokens are refused
  - [x] A log that never holds tokens or personal data
- [x] **Step 4. Logout**
  - [x] "Sign in" and "Sign out" in the header and the mobile menu
  - [x] `/auth/logout` ends our session and Cognito's, so signing in again asks for a password
  - [x] Another site can't sign someone out
- [x] **Step 5. Sign-in needed to create a recipe**
  - [x] `/create` sends signed-out people to sign in, then brings them back
  - [x] Saving checks the session as well
  - [x] A failed save keeps everything that was typed. If the session has ended, the message links to
        sign-in in a new tab

### Next: recipe owners

The order is ownership, editing, then images. **Steps 6 and 7 are one OpenSpec change,
`recipe-ownership`**, in `openspec/changes/`. Editing and images will be a change each.

**Do step 6 before anything else here, and before putting the app online, including the dev site for
test users.** Until then, anyone who can reach the app can create or delete any recipe through
`/api/recipes`, and everyone can see private ones.

- [ ] **Step 6. Recipe ownership**
  - [ ] Have `submit()` store the session's `userId` as `contributorId`, an `ObjectId`. Today it's an
        optional string that API callers can make up. Change the type, the JSON schema and
        `normalize.ts` to match
  - [ ] Protect `POST /api/recipes` and `DELETE /api/recipes/{id}`, as in
        [Protecting things](#protecting-things)
  - [ ] Let only the owner delete a recipe, by putting `contributorId` in the database query
  - [ ] Hide other people's private recipes from the home page, `/recipes/{id}` and both `GET` routes
  - [ ] Require an owner in the JSON schema, so that MongoDB refuses a recipe without one. The seed
        script becomes local only and gives its recipes to the local user. Recipes for the online
        site are created by hand
  - [ ] Welcome people on the home page when there are no recipes to show
  - [ ] Update the OpenAPI spec, the Postman collection, the seed script, and the OpenSpec requirement
        that access doesn't depend on visibility (`openspec/specs/recipe-detail-page/spec.md`)
  - [ ] _Done when_ tests show that one user can't read, change or delete another's private recipe
- [ ] **Step 7. Public or private**
  - [ ] Let people choose on the create form, with the `RadioGroup` that's waiting for this. Today
        `toRecipeInput` makes every recipe private
- [ ] **Editing a recipe.** Before image uploads, so that the photo field is built once for both forms
  - [ ] `/recipes/{id}/edit`, linked from the recipe's page for its owner only. Signed-out people sign
        in first, and anyone else gets a `404`
  - [ ] Reuse `CreateRecipeForm`, passing it an `updateRecipe` action. Ingredients, steps, tags and
        times can only start blank today, so each needs starting values
  - [ ] Saving checks the session, puts `contributorId` in the update's query, and returns to the
        recipe's page
  - [ ] Clearing an optional field removes it from the database. Fields that the form doesn't show,
        such as the image, owner and creation date, are kept
  - [ ] If two tabs edit the same recipe, the last save wins
  - [ ] A delete button, with a confirmation
  - [ ] Must be done before the app goes online, because it's the only way to make a public recipe
        private again
- [ ] **Image uploads to S3.** §6 has the design. Adding, replacing and removing a photo, on both forms

### Later: going online

- [ ] **Step 8. Account page.** Needs Console stage 5
  - [ ] "Sign out everywhere", with an index on the sessions' `userId`
  - [ ] Deleting your account. _Done when_ an interrupted deletion can be finished by running it again
- [ ] **Online dev site in Oregon.** One EC2 server behind CloudFront (§7)
  - [ ] `auth-dev.example.com` for sign-in, and the site's own addresses on the app client
- [ ] **Step 9. Production in N. Virginia.** Needs Console stages 4 and 6
  - [ ] The user pool, server and CloudFront in code, and CI/CD to deploy them
  - [ ] Email from SES, and `auth.example.com` for sign-in
  - [ ] Shorten the 30-second wait when MongoDB is down (§11)
  - [ ] Check what GDPR asks for, because European users' emails would be stored in the US
- [ ] **If wanted:** passkeys

### Where the code is

| File                                                                            | Job                                                                                                      |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/app/auth/login`, `callback` and `logout`                                   | The three routes in §4                                                                                   |
| `src/lib/auth/oidc.ts`                                                          | Everything that talks to Cognito                                                                         |
| `src/lib/auth/session.ts`                                                       | `requireUser()` for pages, `getSession()` for everything else, and `looksSignedIn()` for the header only |
| `src/proxy.ts`                                                                  | The quick redirect                                                                                       |
| `src/lib/auth/sameOrigin.ts`                                                    | The cross-site guard                                                                                     |
| `src/lib/auth/config.ts`, `cookies.ts`, `returnTo.ts`, `redirects.ts`, `log.ts` | One small job each                                                                                       |
| `src/lib/db/users`, `src/lib/db/sessions`                                       | Database access                                                                                          |
| `test/fakeCognito.ts`                                                           | The stand-in for Cognito that the tests use                                                              |

---

## 9. Logging

`logAuthEvent()` writes one `[auth]` line per event to the server's output. It only accepts the
event, the outcome, a reason code and our own user ID.

**It never takes an error object. Tested:** printing an `openid-client` error exposed the user's
email, because the library attaches the token's claims to it. `reasonCode()` turns an error into a
short code first.

When a sign-in fails, the `reason` usually says what to fix:

| `reason`                                       | What it means                                                                                                                                 |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `MISSING_…`                                    | That setting isn't in `.env.local`                                                                                                            |
| `invalid_client`                               | `COGNITO_CLIENT_ID` or `COGNITO_CLIENT_SECRET` is wrong. If it worked last week, check that "Store secret in AWS Secrets Manager" is off (§7) |
| `OAUTH_RESPONSE_IS_NOT_CONFORM`                | `COGNITO_ISSUER` is wrong                                                                                                                     |
| `NO_LOGIN_COOKIE`                              | The sign-in took over 15 minutes, or its last address was opened a second time                                                                |
| `invalid_grant`                                | Cognito refused the code, because it was used already or is over five minutes old                                                             |
| `MongoServerSelectionError`                    | MongoDB isn't running                                                                                                                         |
| No line, and Cognito shows `redirect_mismatch` | The callback URL isn't on the app client's list. A change there can take a minute to work                                                     |

The callback URL contains the authorization code, so it can appear in nginx's request
logs. That's acceptable: a code works once, for five minutes, and only with our secret and
the user's login cookie.

---

## 10. Testing

`npm test` runs every automated test. They need the Docker MongoDB, use a database of their own,
and never contact Cognito.

- [x] **Small pieces:** `returnTo`, the cross-site guard, cookies, the redirect in `proxy.ts` and
      what gets logged
- [x] **Database:** sessions and simultaneous first logins. Ownership comes with step 6
- [x] **Protocol,** with a stand-in for Cognito: wrong signature, issuer, audience, `nonce`, `state`,
      expiry and `token_use`
- [x] **Saving a recipe** with no session, an expired one and a made-up one
- [ ] **Browser,** with Playwright and a stand-in for Cognito: login and back, two tabs, prefetching,
      a failed save and logout. I checked all of these in Chrome while building each step, but
      nothing repeats those checks yet
- [ ] **Infrastructure:** the permanent settings, once production is defined in code
- [ ] **Real Cognito, by hand.** AWS doesn't support automating its sign-in pages
  - [x] Sign up, sign in and sign out
  - [ ] Open `/create` while signed out, sign in, and land back on it
  - [ ] Reset a password with "Forgot your password?"

---

## 11. Known gaps and open questions

**Gaps in what's built:**

- **Resetting a password doesn't end sessions in our app**, because Cognito doesn't tell us about
  it. "Sign out everywhere" (step 8) is the remedy. Storing refresh tokens may not help: AWS's docs
  don't say a reset revokes them.
- Disabling a user in the Console doesn't end their current session (§3.1).
- **If MongoDB is down, signed-in people wait 30 seconds for any page**, because the header looks up
  their session and that's how long the driver keeps trying. `/create` then shows an error.

**To confirm:**

- [ ] **Development pool:** the app client can't read `email`. On its **Attribute permissions** tab,
      `email` should be unticked under **Read**. AWS's docs say that keeps it out of the ID token. We
      never store or log that token either way.
- [ ] **Before production sign-ups:** where the Console sets the issuer format. The docs only describe
      the API, so it may take one command in AWS CloudShell.
- [ ] **Before launch:** CloudFront, nginx and Next.js work together, including Server Actions and
      streamed pages. The build and memory figures are tested. The rest of the hosting design comes
      from the docs.

---

## 12. Sources

**Cognito:**
[managed login](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-managed-login.html) ·
[feature plans](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-sign-in-feature-plans.html) ·
[pricing](https://aws.amazon.com/cognito/pricing/) ·
[settings you can't change](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pool-updating.html) ·
[issuer formats](https://docs.aws.amazon.com/cognito/latest/developerguide/federation-endpoints.html) ·
[authorize](https://docs.aws.amazon.com/cognito/latest/developerguide/authorization-endpoint.html),
[token](https://docs.aws.amazon.com/cognito/latest/developerguide/token-endpoint.html),
[revoke](https://docs.aws.amazon.com/cognito/latest/developerguide/revocation-endpoint.html) and
[logout](https://docs.aws.amazon.com/cognito/latest/developerguide/logout-endpoint.html) endpoints ·
[verifying tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html) ·
[refresh tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html) ·
[app clients and secrets](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-client-apps.html) ·
[MFA](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html) ·
[email](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html) ·
[Post Confirmation trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-post-confirmation.html) ·
[identity pools](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-identity.html)

**SES and S3:**
[SES pricing](https://aws.amazon.com/ses/pricing/) ·
[leaving the SES sandbox](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html) ·
[presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)

**Hosting:**
[EC2 prices](https://aws.amazon.com/ec2/pricing/on-demand/) ·
[`t4g.small` trial](https://aws.amazon.com/ec2/instance-types/t4/) ·
[load balancer prices](https://aws.amazon.com/elasticloadbalancing/pricing/) ·
[address and NAT gateway prices](https://aws.amazon.com/vpc/pricing/) ·
[CloudFront plans](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html) ·
[limiting a server to CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/LocationsOfEdgeServers.html) ·
[Amplify plans](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html),
[private networking](https://docs.aws.amazon.com/amplify/latest/userguide/customize-your-app-vpc.html) and
[release history](https://docs.aws.amazon.com/amplify/latest/userguide/document-history.html) ·
[AWS account plans](https://aws.amazon.com/free/free-tier-faqs/) and
[sign-up types](https://docs.aws.amazon.com/accounts/latest/reference/sign-up-for-aws.html) ·
Atlas [Regions](https://www.mongodb.com/docs/atlas/reference/amazon-aws/),
[latency between Regions](https://www.cloudping.co/),
[AWS outage summaries](https://aws.amazon.com/premiumsupport/technology/pes/),
[free tier limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) and
[prices](https://www.mongodb.com/pricing)

**Next.js:** the 16.5.3 guides bundled in `node_modules/next/dist/docs/`, mainly
authentication, `proxy`, data security, `cookies` and self-hosting

**MongoDB:**
[TTL indexes](https://www.mongodb.com/docs/manual/core/index-ttl/) ·
[upserts with a unique index](https://www.mongodb.com/docs/manual/reference/command/update/) ·
[client-side encryption support](https://www.mongodb.com/docs/manual/core/csfle/reference/compatibility/)

**Standards and guidance:**
[RFC 10017, OAuth for browser-based apps](https://www.rfc-editor.org/rfc/rfc10017) ·
[RFC 9700, OAuth security](https://www.rfc-editor.org/rfc/rfc9700) ·
[NIST 800-63B, session limits](https://pages.nist.gov/800-63-4/sp800-63b.html) ·
[OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) ·
[OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

**Alternatives:**
[Amplify Next.js adapter](https://docs.amplify.aws/nextjs/build-a-backend/server-side-rendering/) ·
[Auth.js joins Better Auth](https://better-auth.com/blog/authjs-joins-better-auth) ·
[Better Auth and Cognito](https://better-auth.com/docs/authentication/cognito) ·
[Clerk pricing](https://clerk.com/pricing)

---
name: NextAuth MongoDB Google
overview: Add Auth.js (NextAuth v5) with email/password stored in MongoDB (bcrypt) plus Google OAuth, wired to your existing login/signup UI and MongoDB Atlas connection.
todos:
  - id: env-google
    content: Add AUTH_SECRET, AUTH_URL, GOOGLE_CLIENT_ID/SECRET; configure Google OAuth redirect URIs
    status: pending
  - id: install-auth
    content: Install next-auth@5, @auth/mongodb-adapter, bcryptjs; export clientPromise from lib/mongodb.js
    status: pending
  - id: auth-config
    content: Create auth.js with Google + Credentials providers, MongoDB adapter, JWT callbacks
    status: pending
  - id: api-routes
    content: Add app/api/auth/[...nextauth]/route.js and app/api/auth/register/route.js
    status: pending
  - id: wire-ui
    content: Update LoginForm, SignupForm, SessionProvider in layout, Navbar session/signOut
    status: pending
  - id: test-deploy
    content: Test signup/login/Google locally; add env vars on host for production
    status: pending
isProject: false
---

# NextAuth: Email/Password + Google with MongoDB

## Current state

- MongoDB works via `[lib/mongodb.js](lib/mongodb.js)` (`getDb()`, `MONGODB_URI`, `MONGODB_DB`).
- Events live in an `events` collection via `[lib/events.js](lib/events.js)`.
- Login/signup UI exists but only calls `preventDefault()` — no real auth (`[components/auth/LoginForm.js](components/auth/LoginForm.js)`, `[components/auth/SignupForm.js](components/auth/SignupForm.js)`).
- **No** `next-auth` installed yet (`[package.json](package.json)`).

## Architecture

```mermaid
flowchart TB
  subgraph signup [Sign up email/password]
    SignupForm --> RegisterAPI["POST /api/auth/register"]
    RegisterAPI --> UsersCol["users collection passwordHash"]
  end

  subgraph login [Log in]
    LoginForm --> SignInCred["signIn credentials"]
    GoogleBtn --> SignInGoogle["signIn google"]
    SignInCred --> AuthRoute["/api/auth/...nextauth"]
    SignInGoogle --> AuthRoute
    AuthRoute --> AuthConfig["auth.js"]
    AuthConfig --> MongoAdapter["MongoDB Adapter"]
    MongoAdapter --> Atlas["MongoDB Atlas"]
    AuthConfig --> JWT["JWT session"]
  end

  subgraph app [App]
    JWT --> Navbar["Navbar session UI"]
    JWT --> Protected["optional middleware"]
  end
```



**Important design choice:** Use **JWT sessions** (`session: { strategy: "jwt" }`). The Credentials provider does not work well with database-only sessions; Google can still use the MongoDB adapter to create/link `users` and `accounts` documents.

---

## Part 1 — External setup (before code)

### Step 1: Generate `AUTH_SECRET`

In a terminal:

```bash
openssl rand -base64 32
```

Put the result in `[.env.local](.env.local)` (project root, next to `package.json`):

```env
AUTH_SECRET=your_generated_secret_here
AUTH_URL=http://localhost:3000
```

For production (e.g. Vercel), set the same vars with your real domain: `AUTH_URL=https://your-domain.com`.

### Step 2: Google OAuth credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/) → create/select a project.
2. **APIs & Services → OAuth consent screen** → External → fill app name (CampusEvents), support email → add your email as test user (while in "Testing").
3. **Credentials → Create credentials → OAuth client ID** → type **Web application**.
4. **Authorized JavaScript origins:** `http://localhost:3000`
5. **Authorized redirect URIs:** `http://localhost:3000/api/auth/callback/google`
6. Copy **Client ID** and **Client secret** into `.env.local`:

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

Later add the same redirect URI for production: `https://YOUR_DOMAIN/api/auth/callback/google`.

---

## Part 2 — Install packages

From project root:

```bash
npm install next-auth@5 @auth/mongodb-adapter bcryptjs
```

- **next-auth@5** — Auth.js for App Router (`auth.js` + route handler).
- **@auth/mongodb-adapter** — stores Google users/accounts in MongoDB.
- **bcryptjs** — hash passwords (never store plain text).

---

## Part 3 — Environment variables (full list)

Add to `[.env.local](.env.local)` (keep existing Mongo vars):


| Variable               | Purpose                                                 |
| ---------------------- | ------------------------------------------------------- |
| `MONGODB_URI`          | Already used                                            |
| `MONGODB_DB`           | Already used                                            |
| `AUTH_SECRET`          | Encrypt/sign sessions (required)                        |
| `AUTH_URL`             | Base URL for callbacks (`http://localhost:3000` in dev) |
| `GOOGLE_CLIENT_ID`     | Google OAuth                                            |
| `GOOGLE_CLIENT_SECRET` | Google OAuth                                            |


Optional: add `.env.example` with placeholder names (no secrets) for documentation.

---

## Part 4 — MongoDB: adapter + users

### 4a. Export `clientPromise` from `[lib/mongodb.js](lib/mongodb.js)`

The MongoDB adapter needs the **client promise**, not only `getDb()`:

```js
export default clientPromise; // used by @auth/mongodb-adapter
export async function getDb() { ... }
```

### 4b. Collections (Atlas)

Auth.js adapter creates/uses:


| Collection            | Used for                                                         |
| --------------------- | ---------------------------------------------------------------- |
| `users`               | All users (email/password + Google)                              |
| `accounts`            | OAuth provider links (Google)                                    |
| `sessions`            | Only if you use database sessions (you will use JWT, so minimal) |
| `verification_tokens` | Email magic links (not needed for this plan)                     |


**Credential users** — on signup, insert into `users` with:

```js
{
  name: "Alex Johnson",
  email: "user@university.edu",   // store lowercase
  emailVerified: null,              // or new Date() if you skip verification
  image: null,
  passwordHash: "<bcrypt hash>",    // custom field — only for email/password users
  createdAt: new Date()
}
```

**Never** store `password` in plain text.

### 4c. Index (recommended)

In Atlas or a one-time script, unique index on email:

```js
db.users.createIndex({ email: 1 }, { unique: true })
```

Prevents duplicate signups.

---

## Part 5 — Auth config file

Create `**auth.js**` at project root (same level as `package.json`):

```js
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import bcrypt from "bcryptjs";
import clientPromise from "@/lib/mongodb";
import { getDb } from "@/lib/mongodb";

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: MongoDBAdapter(clientPromise),
  session: { strategy: "jwt" },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // 1. find user by email in users
        // 2. if !user || !user.passwordHash → return null
        // 3. bcrypt.compare(password, user.passwordHash)
        // 4. return { id: user._id.toString(), email, name, image }
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.id = token.id;
      return session;
    },
  },
});
```

**Google flow:** User clicks “Continue with Google” → Auth.js redirects → callback → adapter creates `users` + `accounts` entries automatically.

**Credentials flow:** `authorize()` reads from `users`, verifies `passwordHash`, returns user object → JWT session.

---

## Part 6 — API routes

### 6a. Auth catch-all route

Create `[app/api/auth/[...nextauth]/route.js](app/api/auth/[...nextauth]/route.js)`:

```js
import { handlers } from "@/auth";
export const { GET, POST } = handlers;
```

This exposes `/api/auth/signin`, `/api/auth/callback/google`, `/api/auth/session`, etc.

### 6b. Register route (signup only)

Create `[app/api/auth/register/route.js](app/api/auth/register/route.js)` — **separate** from NextAuth:

- `POST` body: `{ name, email, password }`
- Validate email format, password length (e.g. min 8 chars)
- Normalize email to lowercase
- Check duplicate in `users`
- `bcrypt.hash(password, 12)`
- `insertOne` user with `passwordHash`
- Return `201` or `409` if email exists

Signup form calls this API, then optionally auto-`signIn("credentials", ...)` or redirect to login.

---

## Part 7 — Wire existing UI

### `[components/auth/SignupForm.jsx](components/auth/SignupForm.js)`

- Controlled inputs (`name`, `email`, `password`)
- `fetch("/api/auth/register", { method: "POST", body: JSON.stringify(...) })`
- Show error/success messages
- On success: `signIn("credentials", { email, password, redirectTo: "/" })` from `next-auth/react`

### `[components/auth/LoginForm.js](components/auth/LoginForm.js)`

- `signIn("credentials", { email, password, redirectTo: "/" })`
- Add **“Continue with Google”** button: `signIn("google", { redirectTo: "/" })`
- Display error if `result?.error` (invalid credentials)

### Session provider

Create `[components/providers/SessionProvider.js](components/providers/SessionProvider.js)` wrapping `next-auth/react` `SessionProvider`.

Wrap children in `[app/layout.js](app/layout.js)` inside `ThemeProvider`.

### `[components/layout/Navbar.js](components/layout/Navbar.js)`

- Use `useSession()` on client: if logged in → show name + **Sign out** (`signOut()`); if not → keep Log in / Sign up.

---

## Part 8 — Optional but recommended

### Middleware (`[middleware.js](middleware.js)` at root)

Protect routes later (e.g. `/dashboard`):

```js
export { auth as middleware } from "@/auth";
export const config = { matcher: ["/dashboard/:path*"] };
```

Not required for initial login/signup only.

### Account linking (same email)

If someone signs up with password then uses Google with the same email, Auth.js may error. For v1, document: use one method per email, or add a `signIn` callback later to link accounts.

### Security checklist

- Passwords: bcrypt only, min length validation
- Rate-limit `/api/auth/register` later (optional)
- HTTPS in production
- Do not commit `.env.local`
- `AUTH_SECRET` must be set in production

---

## Part 9 — Test locally

1. Restart dev server after changing `.env.local`.
2. **Sign up** with email/password → check Atlas `users` has `passwordHash`, no plain password.
3. **Log out** → **Log in** with same email/password.
4. **Google sign-in** → new `users` + `accounts` documents; session in navbar.
5. Wrong password → login fails with message.

---

## Part 10 — Deploy (Vercel)

Add all env vars in hosting dashboard. Update Google OAuth redirect URI to production URL. Redeploy.

---

## Files to add/change (summary)


| Action   | File                                               |
| -------- | -------------------------------------------------- |
| Create   | `auth.js`                                          |
| Create   | `app/api/auth/[...nextauth]/route.js`              |
| Create   | `app/api/auth/register/route.js`                   |
| Create   | `components/providers/SessionProvider.js`          |
| Update   | `lib/mongodb.js` (export `clientPromise`)          |
| Update   | `app/layout.js` (SessionProvider)                  |
| Update   | `LoginForm.js`, `SignupForm.js`                    |
| Update   | `Navbar.js`                                        |
| Optional | `middleware.js`                                    |
| Update   | `.env.local` / `.env.example`                      |
| npm      | `next-auth@5`, `@auth/mongodb-adapter`, `bcryptjs` |


---

## Out of scope for this pass (can add later)

- Forgot password / email verification
- Role-based admin
- Linking Google + password for same email automatically

When you approve this plan, implementation can follow these steps in your repo and hook up your existing auth pages and MongoDB setup.
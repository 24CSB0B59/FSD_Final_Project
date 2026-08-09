# CampusEvents — Complete Tech Stack & Feature Documentation

## 1. Project overview

**CampusEvents** is a full-stack campus event booking web app built on **Next.js 16 (App Router)** with **React 19**, **MongoDB Atlas**, **NextAuth v5**, **Razorpay** payments, **Cloudinary** file storage, and a **QR entry pass** system.

| Layer | Technology |
|--------|------------|
| Framework | Next.js 16.2.6 (App Router) |
| UI | React 19.2.4, Tailwind CSS v4 |
| Runtime | Node.js (Vercel serverless) |
| Database | MongoDB Atlas (`mongodb` driver 6.x) |
| Auth | NextAuth v5 (`next-auth@5 beta`) + `@auth/mongodb-adapter` |
| Payments | Razorpay (`razorpay` npm SDK + Checkout.js) |
| File storage | Cloudinary (`cloudinary` SDK) |
| Password hashing | `bcryptjs` |
| Hosting | Vercel |

**Production URL (example):** `https://campus-events-one.vercel.app`

---

## 2. Core dependencies (`package.json`)

| Package | Version | Used for |
|---------|---------|----------|
| `next` | 16.2.6 | App framework, routing, SSR, API routes |
| `react` / `react-dom` | 19.2.4 | UI components |
| `mongodb` | 6.21.0 | Atlas connection, queries |
| `next-auth` | 5.0.0-beta.31 | Login, sessions, Google OAuth |
| `@auth/mongodb-adapter` | 3.11.2 | OAuth user/account storage in MongoDB |
| `bcryptjs` | 3.0.3 | Email/password hash on signup & login |
| `razorpay` | 2.9.6 | Server-side orders (Node SDK) |
| `cloudinary` | 2.9.0 | Student ID PDF upload |
| `next-cloudinary` | 6.17.5 | Listed in deps; **not used in code** (upload uses `cloudinary` directly) |
| `tailwindcss` | 4.x | Styling |
| `@tailwindcss/postcss` | 4.x | PostCSS integration |
| `eslint` + `eslint-config-next` | 9 / 16.2.6 | Linting |

**Built-in Node APIs:** `crypto` (Razorpay HMAC, pass signatures), `dns` (MongoDB IPv4 preference on Windows).

**External scripts / services (no npm package):**

- Razorpay Checkout: `https://checkout.razorpay.com/v1/checkout.js`
- QR images: `https://api.qrserver.com/v1/create-qr-code/`
- Hero images: Unsplash via `next/image` (`images.unsplash.com`)

---

## 3. MongoDB collections

| Collection | Purpose |
|------------|---------|
| `events` | Event catalog (title, category, date, spots, description, image, etc.) |
| `users` | Email/password users (credentials signup) |
| `accounts` / `sessions` | NextAuth adapter (Google OAuth + sessions) |
| `reservations` | Temporary spot holds (`active` / `expired` / `consumed`) |
| `bookings` | Confirmed tickets + pass metadata |
| `payments` | Razorpay order records before/after pay |

**Connection:** `lib/mongodb.js` — singleton `MongoClient`, dev global cache, IPv4-first DNS, URI normalization (`retryWrites`, `authSource=admin`).

---

## 4. Environment variables

| Variable | Feature(s) |
|----------|------------|
| `MONGODB_URI` | All DB access |
| `MONGODB_DB` | Database name (e.g. `campusEvents`) |
| `AUTH_SECRET` | NextAuth JWT + pass HMAC fallback |
| `AUTH_URL` | NextAuth base URL (local / Vercel) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Student PDF upload |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Payments |
| `TICKET_PRICE_STUDENT` / `TICKET_PRICE_NON_STUDENT` | Ticket pricing (INR) |
| `RESERVATION_TTL_MS` | Hold duration (default 60s; extended on payment) |
| `PASS_SECRET` (optional) | QR pass HMAC; falls back to `AUTH_SECRET` |
| `NODE_ENV` | Dev vs production behavior |

---

## 5. Feature-by-feature tech breakdown

### 5.1 App shell, layout, navigation

| What | Tech / files |
|------|----------------|
| Root layout | `app/layout.js` — Google fonts (`Playfair_Display`, `Source_Sans_3`), metadata |
| Page wrapper | `components/layout/PageShell.js` — Navbar + Footer |
| Navbar | `components/layout/Navbar.js` — client, `usePathname`, mobile menu |
| Auth in navbar | `components/layout/NavbarAuth.js` — `useSession`, Dashboard link, sign out |
| Footer | `components/layout/Footer.js` |
| Buttons | `components/ui/Button.js` — Link or `<button>` variants |
| Session wrapper | `components/providers/SessionProvider.js` — `SessionProvider` from `next-auth/react` |

---

### 5.2 Theme (light / dark)

| What | Tech / files |
|------|----------------|
| CSS variables | `app/globals.css` — `:root` + `.dark`, Tailwind `@theme`, custom animations |
| No-flash script | `public/theme-init.js` + `next/script` `beforeInteractive` in layout |
| Toggle + persistence | `components/providers/ThemeProvider.js` — React Context, `localStorage`, `prefers-color-scheme` |
| Toggle UI | `components/ui/ThemeToggle.js` |

**Stack:** Tailwind v4 `@custom-variant dark`, CSS custom properties, client-side React state.

---

### 5.3 Home page & event listing

| What | Tech / files |
|------|----------------|
| Server page | `app/page.js` — `getEvents()` server-side |
| Events data | `lib/events.js` — MongoDB `events` collection |
| Hero section | `components/home/Hero.js` |
| Hero collage | `components/home/HeroVisual.js` — `next/image`, Unsplash URLs, CSS `clip-path` |
| Event grid | `components/home/EventGrid.js` — client, filter/search, **polling** |
| Event cards | `components/home/EventCard.js` |
| Spots formatting | `lib/format-spots.js` — numeric vs string labels |
| Live spots poll | `GET /api/events/availability?ids=...` every 4s |
| DB error UI | `components/home/DbConnectionError.js` |

**Stack:** Next.js Server Components + Client Components, `fetch` polling, MongoDB.

**Images:** `next.config.mjs` — `remotePatterns` for `images.unsplash.com`.

---

### 5.4 Event detail page

| What | Tech / files |
|------|----------------|
| Dynamic route | `app/events/[id]/page.js` — `generateMetadata`, `getEventById` |
| Not found | `app/events/[id]/not-found.js` |
| Client orchestration | `components/events/EventDetailClient.js` |
| Event info column | `components/events/EventDetailMain.js` |
| Walk-in detection | `lib/event-registration.js` — spots string contains "walk" + "in" |
| Pricing on page | `lib/ticket-pricing.js` — env-based INR prices |

**Stack:** SSR for event data; client for holds, timer, booking panel.

---

### 5.5 Live spot reservations (hold system)

| What | Tech / files |
|------|----------------|
| Session cookie | `lib/reservation-session.js` — `campus_events_session` HTTP-only cookie |
| TTL | `RESERVATION_TTL_MS` env (default 60_000 ms) |
| Core logic | `lib/reservations.js` — create, release, consume, extend, expire |
| Timer UI | `components/events/ReservationTimer.js` |
| Create hold | `POST /api/reservations` |
| Release hold | `DELETE /api/reservations/[id]` |
| Single-event availability | `GET /api/events/[id]/availability` |
| Multi-event availability | `GET /api/events/availability` |

**Behavior:**

- Numeric `events.spots`: reserve decrements spots; release/expire increments; booking **consumes** hold (no double decrement).
- Walk-in events: no hold logic.
- Payment start: `extendReservationForPayment` (+10 min).

**Stack:** MongoDB `$inc`, cookie session ID, client `setInterval` polling (4s).

---

### 5.6 Authentication

| What | Tech / files |
|------|----------------|
| NextAuth config | `auth.js` |
| API route | `app/api/auth/[...nextauth]/route.js` — exports `handlers` |
| Email/password | Credentials provider + `bcrypt.compare` against `users.passwordHash` |
| Google OAuth | `Google` provider + MongoDB adapter |
| Session | JWT strategy; `session.user.id` from token |
| Signup API | `app/api/auth/register/route.js` — `bcrypt.hash`, insert `users` |
| Login page | `app/login/page.js` + `components/auth/LoginForm.js` |
| Signup page | `app/signup/page.js` + `components/auth/SignupForm.js` |
| Google button | `components/auth/GoogleSignInButton.js` — `signIn("google")` |
| Shared UI | `components/auth/AuthCard.js`, `AuthDivider.js` |

**Stack:** NextAuth v5, `@auth/mongodb-adapter`, bcryptjs, Google Cloud OAuth, JWT sessions.

**Production Google OAuth:**

- **Authorized JavaScript origin:** `https://campus-events-one.vercel.app`
- **Redirect URI:** `https://campus-events-one.vercel.app/api/auth/callback/google`
- **Local dev:** `http://localhost:3000` and `http://localhost:3000/api/auth/callback/google`

---

### 5.7 Ticket pricing

| What | Tech / files |
|------|----------------|
| Config | `lib/ticket-pricing.js` |
| Env | `TICKET_PRICE_STUDENT`, `TICKET_PRICE_NON_STUDENT` |
| Walk-in | `getTicketPrice(..., isWalkIn)` → **₹0** |
| Helpers | `requiresPayment`, `formatPriceINR`, `toPaise` (Razorpay) |

**Ticket types:** `student`, `non-student` (student may require PDF).

---

### 5.8 Student ID upload (Cloudinary)

| What | Tech / files |
|------|----------------|
| Validation | `lib/cloudinary.js` — PDF only, max 5 MB |
| Upload | Cloudinary `upload_stream`, folder `campus-events/student-ids`, `resource_type: raw` |
| When | Before paid order (`create-order`) or free booking (`create-booking`) for student tickets |

**Stack:** `cloudinary` Node SDK, multipart `FormData` from browser.

---

### 5.9 Booking flow (non-walk-in)

| What | Tech / files |
|------|----------------|
| Core logic | `lib/create-booking.js` |
| Free path API | `POST /api/bookings` — blocked if `requiresPayment(price)` (402) |
| Paid path | Only after Razorpay verify |
| UI | `components/events/EventBookingPanel.js` |

**Booking document fields:** event/user info, `ticketType`, `price`, `paymentStatus`, `razorpayOrderId`, `razorpayPaymentId`, pass fields, `status: confirmed`.

**Walk-in:** No DB booking; informational UI only.

---

### 5.10 Razorpay payments

| What | Tech / files |
|------|----------------|
| Server SDK | `lib/razorpay.js` — `createRazorpayOrder`, `verifyRazorpaySignature` (HMAC-SHA256) |
| Create order | `POST /api/payments/create-order` — multipart, optional PDF upload, insert `payments` |
| Checkout | Razorpay Checkout.js loaded dynamically in `EventBookingPanel` |
| Verify | `POST /api/payments/verify` — signature check → `createBooking` |
| Idempotency | If payment already `paid`, return existing `bookingId` |

**Stack:** Razorpay Orders API, client modal, server-side signature verification.

**Payment flow:**

1. User clicks **Pay & book**
2. `POST /api/payments/create-order` → Razorpay order + `payments` doc (`status: created`)
3. Razorpay modal opens (Checkout.js)
4. On success → `POST /api/payments/verify` with `order_id`, `payment_id`, `signature`
5. Server verifies HMAC → creates booking + pass → returns success

**Test mode tips:**

- Use test keys (`rzp_test_...`)
- Indian test card: `5267 3181 8797 5449`
- OTP screen: enter any 4–10 digit OTP (e.g. `123456`)
- Or UPI test: `success@razorpay`

---

### 5.11 QR entry pass

| What | Tech / files |
|------|----------------|
| Pass generation | `lib/passes.js` |
| Payload | JSON: `bookingId`, `eventId`, `userId`, `ticketType`, `issuedAt` |
| Signing | HMAC-SHA256 over base64url payload (`PASS_SECRET` or `AUTH_SECRET`) |
| QR content | `campusevents://pass/{payload}.{signature}` |
| QR image | External API `api.qrserver.com` (512×512) |
| Stored on booking | `passId`, `passIssuedAt`, `passSignature`, `passQrValue`, `passQrImageUrl` |
| Download after book | Canvas PNG in `EventBookingPanel` |
| Download from history | Canvas PNG in `components/dashboard/BookingsDashboard.js` |

**Note:** Gate **scan/verify API** at venue is not implemented yet.

---

### 5.12 User dashboard (booking history)

| What | Tech / files |
|------|----------------|
| Page | `app/dashboard/page.js` — auth required, server fetch |
| UI | `components/dashboard/BookingsDashboard.js` — client |
| Query | `bookings.find({ userId })` sorted `createdAt: -1` |
| Features | Event title, ticket, price, status, payment, date, **Download Pass (PNG)** |

**Stack:** Next.js Server Component + client canvas download.

---

## 6. API routes reference

| Method | Route | Auth | Purpose |
|--------|-------|------|---------|
| `*` | `/api/auth/[...nextauth]` | — | NextAuth (login, Google callback, session) |
| `POST` | `/api/auth/register` | No | Email signup |
| `GET` | `/api/events/availability` | No | Bulk spots for home grid |
| `GET` | `/api/events/[id]/availability` | No | Spots + active hold for one event |
| `POST` | `/api/reservations` | Cookie session | Create/renew hold |
| `DELETE` | `/api/reservations/[id]` | Cookie session | Release hold |
| `POST` | `/api/bookings` | Yes | Free-only booking (paid → 402) |
| `POST` | `/api/payments/create-order` | Yes | Razorpay order + payment record |
| `POST` | `/api/payments/verify` | Yes | Verify payment + create booking + pass |

---

## 7. Pages (routes)

| Route | Type | Description |
|-------|------|-------------|
| `/` | Server | Home + event grid |
| `/events/[id]` | Server + client | Event detail, hold, book/pay |
| `/login` | Client | Email + Google login |
| `/signup` | Client | Register + Google |
| `/dashboard` | Server + client | My bookings + pass download |

---

## 8. Styling & UX design system

| Aspect | Implementation |
|--------|----------------|
| CSS framework | Tailwind CSS v4 (`@import "tailwindcss"`) |
| Fonts | `next/font/google` — Playfair Display (display), Source Sans 3 (body) |
| Theme | Classic campus palette (navy, burgundy, gold, cream) |
| Effects | Grain overlay, gold divider, collage clip-paths, fade animations |
| Responsive | Mobile navbar drawer, grid layouts |

---

## 9. Deployment (Vercel)

| Area | Requirement |
|------|-------------|
| Platform | Vercel (serverless Next.js) |
| Build | `npm run build` |
| Env | All variables in Vercel project settings |
| `AUTH_URL` | `https://campus-events-one.vercel.app` |
| Google OAuth | Origins + redirect URI for Vercel domain |
| MongoDB Atlas | Network Access allows Vercel (e.g. `0.0.0.0/0`) |
| Razorpay | Test keys for staging; live keys + KYC for production |

### Vercel environment checklist

```
MONGODB_URI=
MONGODB_DB=campusEvents
AUTH_SECRET=
AUTH_URL=https://campus-events-one.vercel.app
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
TICKET_PRICE_STUDENT=
TICKET_PRICE_NON_STUDENT=
RESERVATION_TTL_MS=600000
```

---

## 10. Project structure

```
my-app/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]/route.js
│   │   ├── auth/register/route.js
│   │   ├── bookings/route.js
│   │   ├── events/availability/route.js
│   │   ├── events/[id]/availability/route.js
│   │   ├── payments/create-order/route.js
│   │   ├── payments/verify/route.js
│   │   ├── reservations/route.js
│   │   └── reservations/[id]/route.js
│   ├── dashboard/page.js
│   ├── events/[id]/page.js
│   ├── login/page.js
│   ├── signup/page.js
│   ├── layout.js
│   ├── page.js
│   └── globals.css
├── auth.js
├── components/
│   ├── auth/
│   ├── dashboard/
│   ├── events/
│   ├── home/
│   ├── layout/
│   ├── providers/
│   └── ui/
├── lib/
│   ├── cloudinary.js
│   ├── create-booking.js
│   ├── event-registration.js
│   ├── events.js
│   ├── format-spots.js
│   ├── mongodb.js
│   ├── passes.js
│   ├── razorpay.js
│   ├── reservation-session.js
│   ├── reservations.js
│   └── ticket-pricing.js
├── public/theme-init.js
├── docs/TECH_STACK.md
├── next.config.mjs
└── package.json
```

---

## 11. Security practices

- Passwords: bcrypt hashed, never stored plain.
- Sessions: JWT via NextAuth; `session.user.id` for authorization.
- Payments: Razorpay HMAC verified server-side before booking.
- Passes: HMAC-signed QR payload (tamper detection possible later).
- Student PDFs: server validation + Cloudinary upload.
- Secrets: `.env.local` locally; Vercel env in production (never commit secrets).
- Paid bookings: direct `POST /api/bookings` rejected when price > 0.

---

## 12. Out of scope (current build)

- QR pass **scanner / entry verification** API at venue
- Razorpay **webhooks** (backup if user closes browser after pay)
- Admin panel for creating/editing events in-app
- Email notifications (booking confirmation)
- `next-cloudinary` React components (package installed but unused)

---

## 13. Post-deploy smoke test

1. Home page loads events from MongoDB
2. Login (email + Google)
3. Open event with numeric spots → hold timer appears
4. Pay & book (Razorpay test) → booking confirmed
5. Download pass PNG
6. Open `/dashboard` → booking listed + pass download works
7. Walk-in event → no booking panel, info-only UI

---

*Last updated: project completion / Vercel deployment phase.*

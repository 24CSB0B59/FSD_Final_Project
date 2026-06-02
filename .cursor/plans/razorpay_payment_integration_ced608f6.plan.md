---
name: Razorpay payment integration
overview: "Integrate Razorpay checkout into the existing booking flow: create a server-side order, open Razorpay on the client, verify payment signature, then confirm the MongoDB booking. Use test mode with student and non-student tickets at ₹1 for easy testing."
todos:
  - id: razorpay-account-env
    content: Add Razorpay test keys + TICKET_PRICE_STUDENT/NON_STUDENT=1 to .env.local; npm install razorpay
    status: completed
  - id: pricing-lib
    content: Update lib/ticket-pricing.js to read prices from env; add requiresPayment helper
    status: completed
  - id: razorpay-server
    content: Create lib/razorpay.js, lib/create-booking.js, payments collection logic
    status: completed
  - id: payment-apis
    content: Add POST /api/payments/create-order and POST /api/payments/verify; gate /api/bookings for paid tickets
    status: completed
  - id: booking-ui
    content: "EventBookingPanel: Razorpay checkout, success/fail/cancel states; load checkout.js"
    status: completed
  - id: reservation-ttl
    content: Extend reservation on payment start or increase RESERVATION_TTL_MS for checkout window
    status: completed
  - id: student-pdf-paid
    content: Handle student PDF upload before payment (temp key or pre-upload to Cloudinary)
    status: completed
isProject: false
---

# Razorpay payment integration (first-time guide)

## What you have today

- Prices in [`lib/ticket-pricing.js`](lib/ticket-pricing.js): student **₹0**, non-student **₹1000**; walk-in events stay **free**.
- [`EventBookingPanel.js`](components/events/EventBookingPanel.js) calls **`POST /api/bookings`** directly and shows success without payment.
- Spot **hold** (~1 min) via [`EventDetailClient.js`](components/events/EventDetailClient.js) + [`lib/reservations.js`](lib/reservations.js).

## Target flow

```mermaid
sequenceDiagram
  participant User
  participant BookingPanel
  participant CreateOrderAPI
  participant Razorpay
  participant VerifyAPI
  participant BookingsAPI
  participant MongoDB

  User->>BookingPanel: Pay and book
  BookingPanel->>CreateOrderAPI: POST create-order
  CreateOrderAPI->>MongoDB: pending payment record
  CreateOrderAPI-->>BookingPanel: orderId, keyId, amount
  BookingPanel->>Razorpay: Open checkout modal
  alt Payment success
    Razorpay-->>BookingPanel: paymentId + signature
    BookingPanel->>VerifyAPI: POST verify
    VerifyAPI->>Razorpay: Validate signature
    VerifyAPI->>BookingsAPI: Finalize booking
    BookingsAPI->>MongoDB: booking + consume reservation
    BookingPanel-->>User: Success UI
  else Payment failed or closed
    Razorpay-->>BookingPanel: dismiss / failure
    BookingPanel-->>User: Payment failed UI
  end
```

**Rule:** Never trust the browser alone — always **verify signature on the server** before creating a confirmed booking.

---

## Part 1 — Razorpay account (one-time, ~15 min)

### Step 1: Sign up

1. Go to [https://dashboard.razorpay.com/signup](https://dashboard.razorpay.com/signup).
2. Complete business/profile details (for **test mode** you can use personal info; full KYC is for **live** payments later).

### Step 2: Stay in Test Mode

- Top of dashboard: ensure mode is **Test Mode** (not Live).
- Test mode uses fake money; no real charges.

### Step 3: Get API keys

1. **Settings → API Keys** (or **Developers → API Keys**).
2. Generate keys if prompted.
3. Copy:
   - **Key ID** (starts with `rzp_test_...`) — safe for frontend.
   - **Key Secret** (starts with `rzp_test_...`) — **server only**, never in React or git.

### Step 4: Test cards (for later UI testing)

In Razorpay docs / dashboard test data:

| Scenario | Card number | CVV | Expiry |
|----------|-------------|-----|--------|
| Success | `4111 1111 1111 1111` | any | any future |
| Failure | `4000 0000 0000 0002` | any | any future |

UPI test: use Razorpay’s test UPI flow in the checkout modal when offered.

---

## Part 2 — Environment variables

Add to [`.env.local`](.env.local) (and [`.env.example`](.env.example) with placeholders):

```env
# Razorpay (test keys from dashboard)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxx

# Ticket prices in INR (whole rupees) — use 1 for testing
TICKET_PRICE_STUDENT=1
TICKET_PRICE_NON_STUDENT=1

# Optional: keep walk-in free (recommended)
# Walk-in still uses getTicketPrice(..., isWalkIn=true) => 0
```

Restart `npm run dev` after changing env.

**Production later:** swap to `rzp_live_...` keys and real prices (`1000` non-student, etc.).

---

## Part 3 — Install Razorpay SDK

From project root:

```bash
npm install razorpay
```

Server uses the official Node SDK in API routes only (not in client components).

---

## Part 4 — Pricing changes (student ₹1 for testing)

Update [`lib/ticket-pricing.js`](lib/ticket-pricing.js):

- Read prices from env with defaults:

```js
const studentPrice = Number(process.env.TICKET_PRICE_STUDENT ?? 0);
const nonStudentPrice = Number(process.env.TICKET_PRICE_NON_STUDENT ?? 1000);
```

- `getTicketPrice(ticketType, isWalkIn)` unchanged logic: walk-in → **0**.
- Add helper `requiresPayment(price) => price > 0` for UI branching.

**Note:** Razorpay amounts are in **paise** (₹1 = `100` paise). Always `amountPaise = price * 100` on the server.

---

## Part 5 — MongoDB: payment records

New collection **`payments`** (before booking is confirmed):

```js
{
  eventId: ObjectId,
  userId: string,
  reservationId: string | null,
  ticketType: "student" | "non-student",
  amountInr: number,
  amountPaise: number,
  razorpayOrderId: string,
  razorpayPaymentId: string | null,
  status: "created" | "paid" | "failed",
  createdAt: Date,
  paidAt: Date | null
}
```

Extend **`bookings`** with optional fields:

```js
razorpayOrderId, razorpayPaymentId, paymentStatus: "paid"
```

This lets you debug and avoid double-booking the same order.

---

## Part 6 — Server APIs (new files)

### 6a. [`lib/razorpay.js`](lib/razorpay.js)

- Initialize `new Razorpay({ key_id, key_secret })`.
- Export `createOrder({ amountPaise, receipt, notes })`.
- Export `verifyPaymentSignature({ orderId, paymentId, signature })` using Razorpay’s documented HMAC:

`HMAC_SHA256(orderId + "|" + paymentId, secret) === signature`

### 6b. `POST /api/payments/create-order`

**Auth required** (same as booking).

Body JSON:

```json
{ "eventId", "ticketType", "reservationId" }
```

Server steps:

1. Load event; compute `price = getTicketPrice(ticketType, isWalkIn)`.
2. If `price === 0` → return `{ skipPayment: true }` (client will call booking API only).
3. Validate active reservation (same rules as [`app/api/bookings/route.js`](app/api/bookings/route.js)).
4. Create Razorpay order: `amount: price * 100`, `currency: "INR"`, `receipt: short unique id`.
5. Insert `payments` doc with `status: "created"`.
6. Return `{ keyId: RAZORPAY_KEY_ID, orderId, amountPaise, currency: "INR" }`.

**Hold timing:** 1-minute hold may expire during checkout. When payment starts, either:

- Bump `RESERVATION_TTL_MS` to `600000` (10 min) in `.env.local`, **or**
- Add `extendReservation(reservationId)` called from create-order (+5 min) — recommended in implementation.

### 6c. `POST /api/payments/verify`

Body JSON:

```json
{
  "razorpay_order_id",
  "razorpay_payment_id",
  "razorpay_signature",
  "eventId",
  "ticketType",
  "reservationId"
}
```

Server steps:

1. Verify signature — if invalid → `400` + `{ status: "failed" }`.
2. Load `payments` by `razorpayOrderId`; ensure `status === "created"` and amounts match.
3. Mark payment `paid`.
4. **Finalize booking** — reuse booking logic (student PDF upload can be sent as separate multipart step — see below).
5. Return `{ status: "success", bookingId }`.

### 6d. Refactor [`app/api/bookings/route.js`](app/api/bookings/route.js)

Split core logic into [`lib/create-booking.js`](lib/create-booking.js) so both:

- **Free / walk-in** path: `POST /api/bookings` (no payment), and
- **Paid** path: called only from `verify` after payment succeeds

For paid tickets, **block** direct `POST /api/bookings` without a verified payment (return 402/400: “Payment required”).

---

## Part 7 — Student PDF + payment (important detail)

Today the student ID is uploaded in one `FormData` to `/api/bookings`.

**Recommended approach for paid flow:**

1. **Before** opening Razorpay: if student ticket needs PDF, validate file on client (size/type).
2. **Option A (simpler):** Upload PDF to a new `POST /api/bookings/upload-student-id` → returns `studentIdTempKey` stored server-side (or Cloudinary URL) tied to `userId + reservationId`.
3. Create Razorpay order (include `studentIdTempKey` in payment notes).
4. On verify success, booking uses stored PDF URL — no second file upload in verify.

**Option B:** Keep single flow for **free** only; for paid student, upload PDF inside verify via multipart (harder in one route).

Plan implementation: **Option A** or upload PDF first in `create-order` multipart (one extra step before Razorpay).

---

## Part 8 — Frontend changes

### 8a. Load Razorpay checkout script

In [`app/layout.js`](app/layout.js) or only on event page:

```html
<script src="https://checkout.razorpay.com/v1/checkout.js" async />
```

Or dynamic load in [`EventBookingPanel.js`](components/events/EventBookingPanel.js) before opening checkout.

### 8b. Update [`EventBookingPanel.js`](components/events/EventBookingPanel.js)

Replace direct `fetch("/api/bookings")` for paid tickets:

1. Validate login, hold, PDF (if needed).
2. `POST /api/payments/create-order` (+ upload PDF if student).
3. If `skipPayment` → existing free booking flow.
4. Else open Razorpay:

```js
const options = {
  key: data.keyId,
  amount: data.amountPaise,
  currency: "INR",
  name: "CampusEvents",
  description: eventTitle,
  order_id: data.orderId,
  handler: async (response) => {
    // POST /api/payments/verify with response fields
  },
  modal: {
    ondismiss: () => setPaymentStatus("cancelled"),
  },
};
const rzp = new window.Razorpay(options);
rzp.on("payment.failed", (r) => setPaymentStatus("failed"));
rzp.open();
```

5. UI states:
   - **idle** → “Pay & book” (show ₹1 in test)
   - **processing** → “Opening payment…”
   - **success** → green confirmation (reuse current success card)
   - **failed** → red message + “Try again”
   - **cancelled** → user closed modal

### 8c. Optional success route

[`app/events/[id]/booking/success/page.js`](app/events/[id]/booking/success/page.js) with `?bookingId=` for shareable confirmation — optional; inline success in panel is enough for v1.

---

## Part 9 — Security checklist

- `RAZORPAY_KEY_SECRET` only in server env.
- Never create bookings on client `handler` alone — always after **`/api/payments/verify`**.
- Reject verify if order amount ≠ expected ticket price.
- Idempotent verify: if payment already `paid`, return existing `bookingId` (no duplicate booking).

---

## Part 10 — Testing checklist (your ₹1 setup)

1. Set `TICKET_PRICE_STUDENT=1` and `TICKET_PRICE_NON_STUDENT=1` in `.env.local`.
2. Event with numeric `spots` > 0; open detail page (hold + timer).
3. Log in → **Pay & book** → Razorpay test modal shows **₹1.00**.
4. Pay with test success card → success UI + `bookings` + `payments` in MongoDB.
5. Use failure test card → “Payment failed”, spot still held until timer (or released on dismiss per your rules).
6. Walk-in event → still **free**, no Razorpay modal.
7. Try paying after hold expired → blocked with clear message.

---

## Part 11 — Go live (later, not for first test)

1. Complete Razorpay KYC → enable **Live Mode**.
2. Replace keys with `rzp_live_...`.
3. Set real prices in env.
4. Add **webhook** `POST /api/webhooks/razorpay` for `payment.captured` (backup if user closes browser after pay) — optional phase 2.
5. Use HTTPS domain in production (`AUTH_URL`, callback URLs).

---

## Files to add/change (implementation summary)

| Action | File |
|--------|------|
| Create | `lib/razorpay.js`, `lib/create-booking.js` |
| Create | `app/api/payments/create-order/route.js` |
| Create | `app/api/payments/verify/route.js` |
| Update | `lib/ticket-pricing.js` (env prices, ₹1 test) |
| Update | `components/events/EventBookingPanel.js` (Razorpay UI + states) |
| Update | `app/api/bookings/route.js` (free only / shared finalize) |
| Update | `.env.example` |
| Optional | Extend reservation TTL on payment start in `lib/reservations.js` |

---

## Why not Socket.io for payments

Payments do not need WebSockets; Razorpay checkout + server verify is the standard pattern and fits your current Next.js + MongoDB stack.

When you approve this plan, implementation can wire Razorpay end-to-end with ₹1 test prices and clear success/failure UI on the event booking panel.

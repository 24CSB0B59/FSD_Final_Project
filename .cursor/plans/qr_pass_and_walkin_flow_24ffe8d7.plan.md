---
name: qr_pass_and_walkin_flow
overview: Add post-booking QR pass generation for non-walk-in events with downloadable PNG output, and change walk-in event UX to show informational UI only (no booking/persistence).
todos:
  - id: add-pass-utils
    content: Create pass utility module for signed payload and QR generation.
    status: completed
  - id: booking-core-pass
    content: Update booking core to issue pass for non-walk-in and skip persistence for walk-ins.
    status: completed
  - id: api-pass-response
    content: Return pass metadata from booking/payment success APIs.
    status: completed
  - id: ui-download-pass
    content: Add success-state pass rendering and PNG download in EventBookingPanel.
    status: completed
  - id: walkin-no-booking-ui
    content: Replace walk-in booking controls with informational non-booking UI.
    status: completed
  - id: verify-flows
    content: Validate paid/free non-walk-in and walk-in paths end-to-end.
    status: completed
isProject: false
---

# QR Pass + Walk-In No-Booking Plan

## Goal
Implement a booking-pass system where non-walk-in successful bookings generate a QR pass that users can download as PNG, while walk-in events do not create bookings and instead show informational UI.

## Scope
- Generate and store pass metadata only for non-walk-in bookings.
- Return pass details from booking/payment APIs so frontend can download PNG pass.
- Replace walk-in booking action with informational "Walk-in only" behavior (no API booking call).

## Implementation Steps

### 1) Add QR/pass utilities
- Create a new utility module for pass payload and QR creation:
  - `lib/passes.js`
- Responsibilities:
  - Build deterministic pass token payload (booking id, event id, user id, timestamp).
  - Generate signed payload/hash (HMAC with server secret, fallback to `AUTH_SECRET`).
  - Produce QR data URL/string to be rendered client-side/downloaded.
- Add dependency for QR generation if not present (server-safe or client-safe based on chosen rendering path).

### 2) Extend booking creation output (non-walk-in only)
- Update booking core flow in:
  - `lib/create-booking.js`
- For `walkIn === true`:
  - Keep `paymentStatus`/price logic but **skip actual booking persistence** per your requirement.
  - Return a dedicated response marker (for API to show informational state).
- For non-walk-in confirmed bookings:
  - Create pass fields in booking doc (example: `passId`, `passIssuedAt`, `passSignature`).
  - Return pass metadata in function response (needed by API layer).

### 3) Update booking/payment APIs to return pass payload
- Update:
  - `app/api/bookings/route.js`
  - `app/api/payments/verify/route.js`
- Behavior:
  - Non-walk-in success response includes `pass` object (passId + qrValue/encoded payload + event/user display fields needed for client PNG rendering).
  - Walk-in requests return informative response without creating booking record.
- Keep existing payment verification integrity checks unchanged.

### 4) Frontend: downloadable PNG pass after success
- Update:
  - `components/events/EventBookingPanel.js`
- Non-walk-in successful flow:
  - Store `pass` from API response.
  - Show “Download Pass (PNG)” button in success card.
  - Render pass card (offscreen/canvas or generated image pipeline) with:
    - Event title
    - Ticket type
    - User name/email
    - Pass/booking ID
    - QR code
  - Trigger download as `.png`.
- Walk-in flow:
  - No booking submission.
  - Replace primary CTA with informational “Walk-in only” UX and guidance text.

### 5) Event-page UX for walk-in
- Update (if needed for cleaner branching):
  - `components/events/EventDetailClient.js`
  - `components/events/EventBookingPanel.js`
- Ensure walk-in events do not attempt hold/payment/booking APIs and do not show ticket purchase controls.

### 6) Data and security checks
- Ensure QR payload is signed and non-tamperable.
- Avoid exposing secrets in payload.
- Keep booking-pass fields minimal but sufficient for later scan/verification extension.

### 7) Validation and regression checks
- Verify these paths:
  - Paid non-walk-in: Razorpay success -> booking confirmed -> pass download works.
  - Free non-walk-in (if any): booking confirmed -> pass download works.
  - Walk-in: no booking created; informational UX only.
- Confirm existing reservation/payment behavior remains intact for non-walk-in.

## Key Files To Change
- `lib/create-booking.js`
- `app/api/bookings/route.js`
- `app/api/payments/verify/route.js`
- `components/events/EventBookingPanel.js`
- `components/events/EventDetailClient.js` (if prop/branching adjustment needed)
- `lib/passes.js` (new)

## Notes
- This plan intentionally keeps scanner/entry verification endpoint out of scope for now.
- Download format will be PNG as requested.
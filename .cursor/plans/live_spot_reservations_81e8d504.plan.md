---
name: Live spot reservations
overview: Add temporary spot holds in MongoDB when a user opens an event detail page (logged in or anonymous via session cookie), show a 1-minute countdown, decrement visible spots for everyone via polling, and release the spot if booking is not completed in time.
todos:
  - id: reservations-lib
    content: Create lib/reservations.js with TTL, create/release/consume, expired cleanup
    status: completed
  - id: reservation-apis
    content: Add POST/DELETE reservation routes and GET availability (single + bulk)
    status: completed
  - id: fix-booking
    content: Update bookings API to consume reservation; avoid double spots decrement
    status: completed
  - id: detail-ui
    content: EventDetailClient + ReservationTimer; wire event detail page and booking panel
    status: completed
  - id: grid-polling
    content: Poll availability in EventGrid every 4s for numeric-spot events
    status: completed
  - id: env-test
    content: Add RESERVATION_TTL_MS to .env.example; test 1-min hold and release flow
    status: completed
isProject: false
---

# Live spot reservations (polling, 1-minute hold)

## Your choices

- **Realtime:** Short polling (every ~4s), not Socket.io — fits Next.js + Vercel and your current stack.
- **Hold starts:** When the **event detail page loads**, even if not logged in — identified by a **browser session cookie**, not only `userId`.

## Important constraint (walk-in events)

Holds apply only when `events.spots` is a **number**. Events with text like `"Walk in registration"` ([`lib/event-registration.js`](lib/event-registration.js)) skip the hold system (no numeric pool).

---

## How it works

```mermaid
sequenceDiagram
  participant User
  participant DetailPage
  participant API
  participant MongoDB
  participant OtherUsers

  User->>DetailPage: Open /events/id
  DetailPage->>API: POST /api/reservations
  API->>MongoDB: release expired, check spots, insert reservation, spots minus 1
  API-->>DetailPage: expiresAt, reservationId
  DetailPage->>DetailPage: Start 1 min countdown

  loop Every 4 seconds
    OtherUsers->>API: GET availability
    API->>MongoDB: count active reservations + bookings
    API-->>OtherUsers: updated spots
  end

  alt Books in time
    User->>API: POST /api/bookings (with reservationId)
    API->>MongoDB: confirm booking, mark reservation consumed
  else Timer expires
    DetailPage->>API: DELETE reservation
    API->>MongoDB: release hold, spots plus 1
  end
```

**Why not Socket.io here:** Socket.io needs a persistent WebSocket server. Next.js API routes on Vercel are short-lived functions — polling + MongoDB is the standard pattern for your setup.

---

## Data model

### New collection: `reservations`

```js
{
  eventId: ObjectId,
  sessionId: string,      // from cookie (anonymous or same browser)
  userId: string | null,    // set if logged in when hold created
  status: "active" | "consumed" | "released" | "expired",
  expiresAt: Date,          // now + 1 min (configurable)
  createdAt: Date
}
```

### Indexes (Atlas)

- `{ eventId: 1, status: 1, expiresAt: 1 }`
- Unique partial: `{ eventId: 1, sessionId: 1 }` where `status: "active"` — one active hold per browser per event

### Spots counter ([`events.spots`](lib/events.js))

Keep your current model: **`events.spots` is the live remaining count**.

- **Reserve:** `$inc: { spots: -1 }` when hold is created (if `spots > 0`)
- **Expire / release / leave without booking:** `$inc: { spots: 1 }`
- **Confirm booking:** mark reservation `consumed` — **do not** `$inc` again ([`app/api/bookings/route.js`](app/api/bookings/route.js) currently decrements on every book; that must change to avoid double-decrement)

---

## Config

Add to [`.env.local`](.env.local) / [`.env.example`](.env.example):

```env
RESERVATION_TTL_MS=60000
```

Later change to `600000` for 10 minutes without code changes (read in [`lib/reservations.js`](lib/reservations.js)).

---

## Server logic — new [`lib/reservations.js`](lib/reservations.js)

| Function | Purpose |
|----------|---------|
| `releaseExpiredReservations(eventId?)` | Find `active` where `expiresAt <= now`, set `expired`, `$inc` spots back |
| `createReservation(eventId, sessionId, userId?)` | Release expired first; if `spots < 1` return error; else insert + `$inc -1` |
| `releaseReservation(reservationId, sessionId)` | Verify owner session; `$inc +1`; status `released` |
| `consumeReservation(reservationId, sessionId)` | On successful book; status `consumed` (no spot change) |
| `getEventAvailability(eventId)` | Return `{ spots, hasActiveHold, reservationId, expiresAt }` for this session |

**Session cookie:** `campus_events_session` (httpOnly, 30 days) — set in POST reserve if missing (`crypto.randomUUID()`).

---

## API routes

| Route | Method | Behavior |
|-------|--------|----------|
| [`app/api/reservations/route.js`](app/api/reservations/route.js) | POST | Body `{ eventId }` — create hold, return timer + id |
| [`app/api/reservations/[id]/route.js`](app/api/reservations/[id]/route.js) | DELETE | Release hold early (tab close optional) |
| [`app/api/events/[id]/availability/route.js`](app/api/events/[id]/availability/route.js) | GET | After releasing expired, return current `spots` + caller’s active hold |
| [`app/api/events/availability/route.js`](app/api/events/availability/route.js) | GET | Optional bulk for home grid: `{ "eventId": spots, ... }` |

All routes call `releaseExpiredReservations()` first so expired holds free slots even without a cron job.

---

## Update booking flow — [`app/api/bookings/route.js`](app/api/bookings/route.js)

- Accept `reservationId` in `FormData`.
- Verify reservation: same `sessionId`, same `eventId`, `status: active`, not expired.
- Insert booking as today.
- Call `consumeReservation()` instead of `$inc: { spots: -1 }`.
- If no `reservationId` but user had active hold for event, use that hold; if no hold, either reject (“start from event page”) or allow book only when spots > 0 and decrement once (your choice — recommend **require active hold** for numeric events).

---

## Frontend

### 1. [`components/events/EventDetailClient.js`](components/events/EventDetailClient.js) (new, client)

Wraps detail content on [`app/events/[id]/page.js`](app/events/[id]/page.js):

- On mount (numeric spots only): `POST /api/reservations`
- Show **countdown** (`ReservationTimer`) — 1:00 → 0:00
- On `0:00`: `DELETE` reservation, show “Hold expired — refresh to try again”, disable Book
- `beforeunload` / `useEffect` cleanup: release hold if still `active` and not booked (frees spot if user leaves early)
- Pass `reservationId`, `expiresAt`, live `spots` into [`EventBookingPanel`](components/events/EventBookingPanel.js)

### 2. [`components/events/ReservationTimer.js`](components/events/ReservationTimer.js)

UI: “Spot held for you — 0:45 remaining” (classic theme).

### 3. [`EventBookingPanel.js`](components/events/EventBookingPanel.js)

- Include `reservationId` in booking `FormData`.
- Disable “Book spot” if hold expired or no reservation (numeric events).
- If not logged in: still show timer; booking still prompts login (existing flow).

### 4. Home grid — [`EventGrid.js`](components/events/EventGrid.js)

- Poll `GET /api/events/availability` every **4 seconds** (only for events with numeric `spots`).
- Update displayed spot counts in cards ([`formatSpots`](lib/format-spots.js) with live number).

### 5. “View details” link

No change required — hold starts on **detail page load** ([`EventCard`](components/home/EventCard.js) already links to `/events/[id]`).

---

## Edge cases to handle

| Case | Behavior |
|------|----------|
| 0 spots left | POST reserve returns 409; detail page shows “Sold out” |
| User opens two tabs | Same cookie → same session; unique index prevents double hold |
| User books in time | Reservation consumed; spots stay down |
| Timer ends | Spot +1; others see it on next poll |
| Walk-in event | No reservation; booking panel unchanged |
| Not logged in | Hold works; login required only at “Book spot” |

---

## Files to add/change (summary)

| Action | File |
|--------|------|
| Create | `lib/reservations.js` |
| Create | `app/api/reservations/route.js` |
| Create | `app/api/reservations/[id]/route.js` |
| Create | `app/api/events/[id]/availability/route.js` |
| Create | `app/api/events/availability/route.js` (bulk) |
| Create | `components/events/EventDetailClient.js`, `ReservationTimer.js` |
| Update | `app/events/[id]/page.js` — use client wrapper |
| Update | `components/events/EventBookingPanel.js` |
| Update | `app/api/bookings/route.js` — consume hold, no double decrement |
| Update | `components/home/EventGrid.js` — polling |
| Update | `.env.example` — `RESERVATION_TTL_MS` |

---

## Testing checklist

1. Event with `spots: 5` — open detail in Chrome → shows 4 on another browser within ~4s.
2. Wait 1 minute without booking → spot returns to 5.
3. Book within 1 minute → spot stays down; booking in `bookings` collection.
4. Walk-in event → no timer, no spot change on page load.
5. Two browsers, two sessions — two independent holds if spots allow.

---

## Later (10-minute timer)

Set `RESERVATION_TTL_MS=600000` in `.env.local` and restart dev server.

## Optional phase 2 (not in this plan)

Socket.io or Pusher only if you outgrow polling; not needed for campus-scale traffic initially.

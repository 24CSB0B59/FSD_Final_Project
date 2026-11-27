// Comprehensive test script to verify all platform functions and APIs
import http from "node:http";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

let testSessionCookie = null;
let testEventId = null;
let testEventInitialSpots = null;
let testReservationId = null;

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    ...(options.headers || {}),
  };
  if (options.body && typeof options.body === "object" && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  if (options.cookie) {
    headers["Cookie"] = options.cookie;
  } else if (testSessionCookie) {
    headers["Cookie"] = testSessionCookie;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const setCookie = res.headers.get("set-cookie");
  if (setCookie && !testSessionCookie) {
    const match = setCookie.match(/campus_events_session=([^;]+)/);
    if (match) {
      testSessionCookie = `campus_events_session=${match[1]}`;
    }
  }

  let data;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  return { status: res.status, headers: res.headers, data };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runTests() {
  console.log("==================================================");
  console.log("   CampusEvents Comprehensive Automated Tests    ");
  console.log("==================================================");
  console.log(`Testing target: ${BASE_URL}\n`);

  let passed = 0;
  let failed = 0;

  async function step(name, fn) {
    process.stdout.write(`• ${name}... `);
    try {
      await fn();
      console.log("PASSED \x1b[32m✓\x1b[0m");
      passed++;
    } catch (err) {
      console.log("FAILED \x1b[31m✗\x1b[0m");
      console.error(`  Error: ${err.message}`);
      failed++;
    }
  }

  // 1. Home page rendering & proxy cookie check
  await step("Home Page (GET /) returns 200 & assigns session cookie", async () => {
    const res = await request("/");
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(typeof res.data === "string", "Expected HTML response");
    assert(res.data.includes("CampusEvents") || res.data.includes("events"), "HTML should contain event content");
    assert(testSessionCookie !== null, "Session cookie should be assigned by proxy");
  });

  // 2. Events API
  await step("Events API (GET /api/events) returns event list", async () => {
    const res = await request("/api/events");
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const eventList = Array.isArray(res.data) ? res.data : res.data.events;
    assert(Array.isArray(eventList), "Expected JSON array of events");
    assert(eventList.length > 0, "Expected at least 1 event in database");
    const numericEvent = eventList.find((e) => typeof e.spots === "number");
    assert(numericEvent, "Expected at least 1 numeric capacity event");
    testEventId = numericEvent.id;
    testEventInitialSpots = numericEvent.spots;
    console.log(`(Testing with Event: "${numericEvent.title}" [${testEventId}], Spots: ${testEventInitialSpots})`);
  });

  // 3. Event availability API
  await step("Availability API (GET /api/events/:id/availability) returns spot counts", async () => {
    const res = await request(`/api/events/${testEventId}/availability`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(typeof res.data.spots === "number", "Expected numeric spots");
    assert(res.data.numericSpots === true, "Expected numericSpots true");
  });

  // 4. Bulk availability API
  await step("Bulk Availability API (GET /api/events/availability?ids=...) returns valid spots map", async () => {
    const res = await request(`/api/events/availability?ids=${testEventId}`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(typeof res.data.spots === "object", "Expected spots dictionary");
    assert(res.data.spots[testEventId] !== undefined, "Expected eventId in dictionary");
  });

  // 5. Reservation hold creation & exact spot decrement
  let spotsAfterHold;
  await step("Spot Reservation (POST /api/reservations) creates hold & decrements exactly 1 spot", async () => {
    const res = await request("/api/reservations", {
      method: "POST",
      body: { eventId: testEventId },
    });
    assert(res.status === 201 || res.status === 200, `Expected 200/201, got ${res.status}`);
    assert(res.data.reservationId, "Expected reservationId in response");
    assert(res.data.expiresAt, "Expected expiresAt timestamp");
    testReservationId = res.data.reservationId;
    spotsAfterHold = res.data.spots;
    assert(spotsAfterHold === testEventInitialSpots - 1, `Expected ${testEventInitialSpots - 1} spots, got ${spotsAfterHold}`);
  });

  // 6. Reload / duplicate hold idempotency check (Same user/session)
  await step("Duplicate hold / Reload from same session reuses hold & does NOT decrement seats again", async () => {
    const res = await request("/api/reservations", {
      method: "POST",
      body: { eventId: testEventId },
    });
    assert(res.status === 200 || res.status === 201, `Expected 200/201, got ${res.status}`);
    assert(res.data.reservationId === testReservationId, "Should return existing reservationId");
    assert(res.data.spots === spotsAfterHold, `Spots should remain ${spotsAfterHold}, but got ${res.data.spots}`);
  });

  // 7. Other client view (Session B) consistency check
  const sessionBCookie = `campus_events_session=test-session-b-${Date.now()}`;
  await step("Another client/browser (Session B) sees exactly 1 less seat (never 2 less)", async () => {
    const res = await request(`/api/events/${testEventId}/availability`, {
      cookie: sessionBCookie,
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.data.spots === spotsAfterHold, `Session B must see ${spotsAfterHold} spots (1 held by Session A), got ${res.data.spots}`);
    assert(res.data.hasActiveHold === false, "Session B should not have active hold");
  });

  // 8. Release reservation & verify restoration
  await step("Release Hold (DELETE /api/reservations/:id) restores seat count immediately", async () => {
    const res = await request(`/api/reservations/${testReservationId}`, {
      method: "DELETE",
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.data.released === true, "Expected released: true");

    // Check availability now
    const availRes = await request(`/api/events/${testEventId}/availability`);
    assert(availRes.data.spots === testEventInitialSpots, `Expected spots restored to ${testEventInitialSpots}, got ${availRes.data.spots}`);
  });

  // 9. Auth registration
  const testEmail = `qa_test_${Date.now()}@example.com`;
  await step("User Registration (POST /api/auth/register) validates input & creates user", async () => {
    // Test validation: short password
    const failRes = await request("/api/auth/register", {
      method: "POST",
      body: { name: "QA Tester", email: testEmail, password: "short" },
    });
    assert(failRes.status === 400, `Expected 400 for short password, got ${failRes.status}`);

    // Valid registration
    const successRes = await request("/api/auth/register", {
      method: "POST",
      body: { name: "QA Tester", email: testEmail, password: "StrongPassword123!" },
    });
    assert(successRes.status === 201, `Expected 201 for valid registration, got ${successRes.status}`);
  });

  // 10. Forgot password & reset password flow
  let resetToken = null;
  await step("Forgot Password (POST /api/auth/forgot-password) generates secure reset link", async () => {
    const res = await request("/api/auth/forgot-password", {
      method: "POST",
      body: { email: testEmail },
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.data.success === true, "Expected success: true");
    assert(res.data.resetUrl, "Expected resetUrl in response");
    const urlObj = new URL(res.data.resetUrl);
    resetToken = urlObj.searchParams.get("token");
    assert(resetToken, "Expected token query parameter in resetUrl");
  });

  await step("Reset Password (POST /api/auth/reset-password) updates password successfully", async () => {
    const res = await request("/api/auth/reset-password", {
      method: "POST",
      body: {
        email: testEmail,
        token: resetToken,
        newPassword: "BrandNewPassword2026!",
      },
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.data.success === true, "Expected success: true");
  });

  // 11. RBAC route protection checks (Unauthorized calls)
  await step("RBAC: POST /api/events rejects unauthenticated requests with 403", async () => {
    const res = await request("/api/events", {
      method: "POST",
      body: {
        title: "Malicious Event",
        date: "2026-12-01",
        time: "10:00",
        location: "Hall",
        description: "Test",
        spots: 50,
      },
    });
    assert(res.status === 403 || res.status === 401, `Expected 403/401, got ${res.status}`);
  });

  await step("RBAC: GET /api/admin/bookings rejects unauthenticated requests with 403", async () => {
    const res = await request("/api/admin/bookings");
    assert(res.status === 403 || res.status === 401, `Expected 403/401, got ${res.status}`);
  });

  await step("RBAC: GET /api/admin/stats rejects unauthenticated requests with 403", async () => {
    const res = await request("/api/admin/stats");
    assert(res.status === 403 || res.status === 401, `Expected 403/401, got ${res.status}`);
  });

  // 12. Page routes status checks
  await step("Page Route: /events/:id returns 200", async () => {
    const res = await request(`/events/${testEventId}`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await step("Page Route: /login returns 200", async () => {
    const res = await request("/login");
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await step("Page Route: /signup returns 200", async () => {
    const res = await request("/signup");
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await step("Page Route: /forgot-password returns 200", async () => {
    const res = await request("/forgot-password");
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await step("Page Route: /reset-password returns 200", async () => {
    const res = await request(`/reset-password?token=mocktoken&email=${encodeURIComponent(testEmail)}`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  console.log("\n==================================================");
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});

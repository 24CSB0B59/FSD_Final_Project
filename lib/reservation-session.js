import { cookies } from "next/headers";

export const SESSION_COOKIE = "campus_events_session";

export function getReservationTtlMs() {
  const ms = Number(process.env.RESERVATION_TTL_MS);
  return Number.isFinite(ms) && ms > 0 ? ms : 60000;
}

export async function getSessionId() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

export async function getOrCreateSessionId() {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE)?.value;
  if (existing) {
    return existing;
  }

  const sessionId = crypto.randomUUID();
  cookieStore.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  return sessionId;
}

import crypto from "crypto";

function getPassSecret() {
  return process.env.PASS_SECRET || process.env.AUTH_SECRET || "dev-pass-secret";
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function buildPassData({ bookingId, eventId, userId, ticketType, createdAt }) {
  const issuedAt = createdAt ?? new Date().toISOString();
  const payload = {
    bookingId,
    eventId,
    userId,
    ticketType,
    issuedAt,
  };
  const payloadText = JSON.stringify(payload);
  const payloadEncoded = toBase64Url(payloadText);
  const signature = crypto
    .createHmac("sha256", getPassSecret())
    .update(payloadEncoded)
    .digest("hex");

  const token = `${payloadEncoded}.${signature}`;
  const qrValue = `campusevents://pass/${token}`;
  const passId = `PASS-${bookingId.slice(-8).toUpperCase()}`;

  return {
    passId,
    token,
    signature,
    issuedAt,
    qrValue,
  };
}

export function createQrImageUrl(value) {
  const encoded = encodeURIComponent(value);
  return `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encoded}`;
}

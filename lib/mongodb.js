// MongoDB Atlas — shared client for the app and @auth/mongodb-adapter
import dns from "node:dns";
import { MongoClient } from "mongodb";

// Prefer IPv4 on Windows (avoids some Atlas TLS issues)
dns.setDefaultResultOrder("ipv4first");

const dbName = process.env.MONGODB_DB;

if (!process.env.MONGODB_URI) {
  throw new Error("Missing MONGODB_URI in .env.local");
}
if (!dbName) {
  throw new Error("Missing MONGODB_DB in .env.local");
}

/** Normalize Atlas SRV URI (db name + standard query params). */
function buildMongoUri() {
  const raw = process.env.MONGODB_URI.trim();
  const parsed = new URL(raw.replace(/^mongodb\+srv:/, "https:").replace(/^mongodb:/, "http:"));

  if (!parsed.hostname) {
    throw new Error("MONGODB_URI is invalid.");
  }

  const protocol = raw.startsWith("mongodb+srv://") ? "mongodb+srv:" : "mongodb:";
  const auth = parsed.username
    ? `${decodeURIComponent(parsed.username)}:${decodeURIComponent(parsed.password)}@`
    : "";

  const pathname = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : `/${dbName}`;

  const params = new URLSearchParams(parsed.searchParams);
  if (!params.has("retryWrites")) {
    params.set("retryWrites", "true");
  }
  if (!params.has("w")) {
    params.set("w", "majority");
  }
  if (!params.has("authSource")) {
    params.set("authSource", "admin");
  }

  const query = params.toString();
  return `${protocol}//${auth}${parsed.hostname}${pathname}${query ? `?${query}` : ""}`;
}

const uri = buildMongoUri();

const clientOptions = {
  serverSelectionTimeoutMS: 20000,
  family: 4,
  autoSelectFamily: false,
};

function connectClient() {
  const client = new MongoClient(uri, clientOptions);
  return client.connect().catch((err) => {
    if (process.env.NODE_ENV === "development") {
      global._mongoClientPromise = undefined;
    }
    throw enrichMongoError(err);
  });
}

function enrichMongoError(err) {
  const message = err?.message ?? "";
  if (
    message.includes("TLS") ||
    message.includes("SSL") ||
    message.includes("alert internal error")
  ) {
    err.userMessage =
      "Cannot connect to MongoDB Atlas (TLS error). In Atlas → Network Access, add your current IP or 0.0.0.0/0 for testing, then restart npm run dev.";
  }
  return err;
}

let clientPromise;

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = connectClient();
  }
  clientPromise = global._mongoClientPromise;
} else {
  clientPromise = connectClient();
}

export default clientPromise;

export async function getDb() {
  try {
    const connectedClient = await clientPromise;
    return connectedClient.db(dbName);
  } catch (err) {
    throw enrichMongoError(err);
  }
}

import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getDb } from "@/lib/mongodb";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { email } = await req.json();

    if (!email?.trim()) {
      return NextResponse.json(
        { error: "Email address is required." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const user = await db
      .collection("users")
      .findOne({ email: normalizedEmail });

    if (!user) {
      // Don't leak user existence, return friendly response
      return NextResponse.json(
        {
          success: true,
          message:
            "If an account exists with that email, a reset link has been prepared.",
        },
        { status: 200 }
      );
    }

    // Generate secure random reset token
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour validity

    await db.collection("password_resets").updateOne(
      { email: normalizedEmail },
      {
        $set: {
          email: normalizedEmail,
          token,
          expiresAt,
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    const protocol = req.headers.get("x-forwarded-proto") || "http";
    const host = req.headers.get("host") || "localhost:3000";
    const origin = `${protocol}://${host}`;
    const resetUrl = `${origin}/reset-password?token=${token}&email=${encodeURIComponent(
      normalizedEmail
    )}`;

    console.log(`[Password Reset] Reset URL for ${normalizedEmail}: ${resetUrl}`);

    return NextResponse.json(
      {
        success: true,
        message: "Password reset link has been prepared.",
        resetUrl,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Forgot Password error:", error);
    return NextResponse.json(
      { error: "Internal Server Error. Please try again." },
      { status: 500 }
    );
  }
}


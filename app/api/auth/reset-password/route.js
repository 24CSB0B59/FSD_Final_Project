import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongodb";

export async function POST(req) {
  try {
    const { email, token, newPassword } = await req.json();

    if (!email?.trim() || !token?.trim() || !newPassword) {
      return NextResponse.json(
        { error: "Email, token, and new password are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const db = await getDb();

    // Verify token and expiration
    const resetRecord = await db.collection("password_resets").findOne({
      email: normalizedEmail,
      token: token.trim(),
    });

    if (!resetRecord) {
      return NextResponse.json(
        { error: "Invalid password reset link. Please request a new one." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(resetRecord.expiresAt)) {
      await db.collection("password_resets").deleteOne({ _id: resetRecord._id });
      return NextResponse.json(
        { error: "Password reset link has expired. Please request a new one." },
        { status: 400 }
      );
    }

    // Hash the new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update user password
    const updateResult = await db.collection("users").updateOne(
      { email: normalizedEmail },
      { $set: { passwordHash } }
    );

    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { error: "User account not found." },
        { status: 404 }
      );
    }

    // Invalidate reset token after successful reset
    await db.collection("password_resets").deleteOne({ _id: resetRecord._id });

    return NextResponse.json(
      {
        success: true,
        message: "Your password has been reset successfully. You can now log in.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Reset Password API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error. Please try again." },
      { status: 500 }
    );
  }
}


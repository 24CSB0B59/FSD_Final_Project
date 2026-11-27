import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongodb";
import { isAdminEmail } from "@/lib/rbac";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  try {
    const { name, email, password } = await req.json();

    // 1. Validate input
    if (!name?.trim() || !email?.trim() || !password) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 2. Check duplicate email
    const existingUser = await db
      .collection("users")
      .findOne({ email: normalizedEmail });

    const passwordHash = await bcrypt.hash(password, 12);
    const assignedRole = isAdminEmail(normalizedEmail) ? "admin" : "user";

    if (existingUser) {
      // If user signed up via Google first (no password yet), link password
      if (!existingUser.passwordHash) {
        await db.collection("users").updateOne(
          { _id: existingUser._id },
          {
            $set: {
              passwordHash,
              name: existingUser.name || name.trim(),
              role: existingUser.role === "admin" ? "admin" : assignedRole,
            },
          }
        );
        return NextResponse.json(
          { message: "Password added to existing account successfully" },
          { status: 200 }
        );
      }

      return NextResponse.json(
        { error: "Email already exists" },
        { status: 409 }
      );
    }

    // 3. Insert new user
    await db.collection("users").insertOne({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: assignedRole,
      image: null,
      emailVerified: null,
      createdAt: new Date(),
    });

    // 4. Success
    return NextResponse.json(
      { message: "User registered successfully" },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register API error:", error);

    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

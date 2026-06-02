import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongodb";

export async function POST(req) {
  try {
    const { name, email, password } = await req.json();

    // 1. Validate input
    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    const db = await getDb();

    // 2. Check duplicate email
    const existingUser = await db
      .collection("users")
      .findOne({ email: normalizedEmail });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email already exists" },
        { status: 409 }
      );
    }

    // 3. Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // 4. Insert user
    await db.collection("users").insertOne({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      image: null,
      emailVerified: null,
      createdAt: new Date(),
    });

    // 5. Success
    return NextResponse.json(
      { message: "User registered successfully" },
      { status: 201 }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}


// Signup Form
//     |
//     v
// POST /api/auth/register
//     |
//     v
// Read name,email,password
//     |
//     v
// Validate fields
//     |
//     v
// Check duplicate email
//     |
//     v
// bcrypt.hash(password, 12)
//     |
//     v
// Insert into users collection
//     |
//     v
// Return 201 Success
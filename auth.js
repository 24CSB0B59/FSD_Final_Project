import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import bcrypt from "bcryptjs";
import clientPromise from "@/lib/mongodb";
import { getDb } from "@/lib/mongodb";
import { getEffectiveRole, isAdminEmail } from "@/lib/rbac";

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  adapter: MongoDBAdapter(clientPromise),
  session: { strategy: "jwt" },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials.email?.toLowerCase().trim();
        const password = credentials.password;
      
        if (!email || !password) {
          return null;
        }
      
        const db = await getDb();
      
        const user = await db.collection("users").findOne({ email });
      
        if (!user || !user.passwordHash) {
          return null;
        }
      
        const isValid = await bcrypt.compare(
          password,
          user.passwordHash
        );
      
        if (!isValid) {
          return null;
        }

        const role = getEffectiveRole(user);

        // If email is in ADMIN_EMAILS but DB doesn't have role="admin", sync it
        if (role === "admin" && user.role !== "admin") {
          await db.collection("users").updateOne(
            { _id: user._id },
            { $set: { role: "admin" } }
          );
        }
      
        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
          role,
        };
      }
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id || user._id?.toString() || token.sub;
        token.role = user.role || getEffectiveRole(user);
      }
      if (!token.id && token.sub) {
        token.id = token.sub;
      }
      if (!token.role) {
        const email = token.email || "";
        if (isAdminEmail(email)) {
          token.role = "admin";
        } else {
          try {
            const db = await getDb();
            const dbUser = await db.collection("users").findOne({ email });
            token.role = getEffectiveRole(dbUser);
          } catch {
            token.role = "user";
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id || token.sub;
        session.user.role = token.role || (isAdminEmail(session.user.email) ? "admin" : "user");
      }
      return session;
    },
  },
});

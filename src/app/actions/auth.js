"use server";

import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { encrypt, logoutSession } from "@/lib/auth";
import { cookies } from "next/headers";

const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export async function loginAction(prevState, formData) {
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString();

  if (!email || !password) {
    return { error: "Please enter both email and password." };
  }

  const now = Date.now();
  const record = loginAttempts.get(email);
  if (record && record.count >= MAX_ATTEMPTS && now - record.firstAttempt < LOCKOUT_MS) {
    return { error: "Too many failed login attempts. Please try again in 15 minutes." };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      const current = loginAttempts.get(email);
      loginAttempts.set(email, {
        count: current && now - current.firstAttempt < LOCKOUT_MS ? current.count + 1 : 1,
        firstAttempt: current && now - current.firstAttempt < LOCKOUT_MS ? current.firstAttempt : now,
      });
      return { error: "Invalid email or password." };
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      const current = loginAttempts.get(email);
      loginAttempts.set(email, {
        count: current && now - current.firstAttempt < LOCKOUT_MS ? current.count + 1 : 1,
        firstAttempt: current && now - current.firstAttempt < LOCKOUT_MS ? current.firstAttempt : now,
      });
      return { error: "Invalid email or password." };
    }

    loginAttempts.delete(email);

    if (user.role !== "ADMIN") {
      return { error: "Unauthorized access. Admin role required." };
    }

    // Encrypt session
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const session = await encrypt({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      expires,
    });

    // Save cookie
    const cookieStore = await cookies();
    cookieStore.set("admin_session", session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      expires,
      sameSite: "lax",
      path: "/",
    });

    return { success: true, user: { name: user.name, email: user.email, role: user.role } };
  } catch (error) {
    console.error("Login error:", error);
    return { error: "An unexpected error occurred. Please try again." };
  }
}

export async function registerAction(prevState, formData) {
  const name = formData.get("name")?.toString().trim();
  const email = formData.get("email")?.toString().trim();
  const password = formData.get("password")?.toString();

  if (!name || !email || !password) {
    return { error: "All fields are required." };
  }

  if (password.length < 6) {
    return { error: "Password must be at least 6 characters long." };
  }

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return { error: "A user with this email already exists." };
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "USER",
      },
    });

    // Encrypt session
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const session = await encrypt({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      expires,
    });

    // Save cookie
    const cookieStore = await cookies();
    cookieStore.set("admin_session", session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      expires,
      sameSite: "lax",
      path: "/",
    });

    return { success: true, user: { name: user.name, email: user.email, role: user.role } };
  } catch (error) {
    console.error("Register error:", error);
    return { error: "An error occurred while creating your account. Please try again." };
  }
}

export async function logoutAction() {
  await logoutSession();
  return { success: true };
}

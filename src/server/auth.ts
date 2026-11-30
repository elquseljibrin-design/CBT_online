// src/server/auth.ts
import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { adminAuth } from "../lib/firebase-admin.ts";

export type UserRole = "SUPER_ADMIN" | "ADMIN_SEKOLAH" | "GURU" | "SISWA";

export interface AuthenticatedUser {
  id: number;
  uid: string;
  schoolId: number | null;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string;
}

export interface AuthRequest extends Request {
  currentUser?: AuthenticatedUser;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString("hex");

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

interface SessionTokenPayload {
  userId: number;
  uid: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionTokenPayload, "exp">): string {
  const fullPayload: SessionTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 3, // 3 days
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(data).digest("base64url");
  return `scbt.${data}.${sig}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token.startsWith("scbt.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, data, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function authenticateBearerToken(token: string): Promise<AuthenticatedUser | null> {
  // 1. Check custom signed session token
  const sessionPayload = verifySessionToken(token);
  if (sessionPayload) {
    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.id, sessionPayload.userId))
      .limit(1);
    if (!found || !found.isActive) return null;
    return {
      id: found.id,
      uid: found.uid,
      schoolId: found.schoolId,
      username: found.username,
      email: found.email,
      fullName: found.fullName,
      role: found.role as UserRole,
      avatarUrl: found.avatarUrl,
    };
  }

  // 2. Otherwise verify Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || `${decoded.uid}@firebase.local`).toLowerCase();
    const [existingByUid] = await db
      .select()
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    if (existingByUid) {
      if (!existingByUid.isActive) return null;
      return {
        id: existingByUid.id,
        uid: existingByUid.uid,
        schoolId: existingByUid.schoolId,
        username: existingByUid.username,
        email: existingByUid.email,
        fullName: existingByUid.fullName,
        role: existingByUid.role as UserRole,
        avatarUrl: existingByUid.avatarUrl,
      };
    }

    // Check by email to link existing user
    const [existingByEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingByEmail) {
      const [updated] = await db
        .update(users)
        .set({
          uid: decoded.uid,
          lastLoginAt: new Date(),
          avatarUrl: decoded.picture || existingByEmail.avatarUrl,
        })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      return {
        id: updated.id,
        uid: updated.uid,
        schoolId: updated.schoolId,
        username: updated.username,
        email: updated.email,
        fullName: updated.fullName,
        role: updated.role as UserRole,
        avatarUrl: updated.avatarUrl,
      };
    }

    // Create new user safely with upsert (default role GURU for newly signed-in Google educators unless existing)
    const usernameBase = email.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "");
    const uniqueUsername = `${usernameBase}_${decoded.uid.slice(0, 5)}`;
    const [created] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        username: uniqueUsername,
        email,
        fullName: decoded.name || usernameBase,
        role: "GURU",
        avatarUrl: decoded.picture || "",
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          lastLoginAt: new Date(),
        },
      })
      .returning();

    return {
      id: created.id,
      uid: created.uid,
      schoolId: created.schoolId,
      username: created.username,
      email: created.email,
      fullName: created.fullName,
      role: created.role as UserRole,
      avatarUrl: created.avatarUrl,
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Sesi tidak ditemukan. Silakan login kembali." });
  }
  const token = authHeader.slice(7).trim();
  const user = await authenticateBearerToken(token);
  if (!user) {
    return res.status(401).json({ error: "Token tidak valid atau sesi telah berakhir." });
  }
  req.currentUser = user;
  next();
};

export const requireRole = (...allowed: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return res.status(401).json({ error: "Autentikasi diperlukan." });
    }
    if (!allowed.includes(req.currentUser.role)) {
      return res.status(403).json({ error: "Anda tidak memiliki izin untuk mengakses fitur ini." });
    }
    next();
  };
};

import { eq, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, admins, idCards, serverConfig, InsertAdmin, InsertIdCard } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Users (OAuth) ───────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  textFields.forEach((field) => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  });
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = 'admin';
    updateSet.role = 'admin';
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Admins (Token-based) ─────────────────────────────────────────────────────

export async function getAdminByToken(token: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(admins).where(eq(admins.token, token)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getAllAdmins() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(admins).orderBy(desc(admins.createdAt));
}

export async function createAdmin(data: InsertAdmin) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.insert(admins).values(data);
  return true;
}

export async function deleteAdmin(token: string) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  // 해당 총판이 발급한 민증도 삭제
  await db.delete(idCards).where(eq(idCards.enrollmentToken, token));
  await db.delete(admins).where(eq(admins.token, token));
  return true;
}

// ─── ID Cards ─────────────────────────────────────────────────────────────────

export async function getIdCardByToken(token: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(idCards).where(eq(idCards.token, token)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getIdCardsByEnrollmentToken(enrollmentToken: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(idCards).where(eq(idCards.enrollmentToken, enrollmentToken)).orderBy(desc(idCards.createdAt));
}

export async function getAllIdCards() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(idCards).orderBy(desc(idCards.createdAt));
}

export async function createIdCard(data: InsertIdCard) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.insert(idCards).values(data);
  return true;
}

export async function updateIdCard(token: string, data: Partial<InsertIdCard>) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(idCards).set(data).where(eq(idCards.token, token));
  return true;
}

export async function deleteIdCard(token: string) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const card = await getIdCardByToken(token);
  await db.delete(idCards).where(eq(idCards.token, token));
  return card;
}

// ─── Server Config ────────────────────────────────────────────────────────────

export async function getServerConfig() {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(serverConfig).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function updateNotice(notice: string) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const existing = await getServerConfig();
  if (existing) {
    await db.update(serverConfig).set({ notice }).where(eq(serverConfig.id, existing.id));
  } else {
    await db.insert(serverConfig).values({ notice });
  }
  return true;
}

import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, date } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// 관리자/총판 테이블 (토큰 기반)
export const admins = mysqlTable("admins", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 64 }).notNull().unique(),
  adminId: varchar("adminId", { length: 64 }).notNull(),
  role: mysqlEnum("role", ["admin", "distributor"]).default("distributor").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Admin = typeof admins.$inferSelect;
export type InsertAdmin = typeof admins.$inferInsert;

// 민증(ID Card) 테이블
export const idCards = mysqlTable("idCards", {
  id: int("id").autoincrement().primaryKey(),
  enrollmentToken: varchar("enrollmentToken", { length: 64 }).notNull(), // 발급한 총판/관리자 토큰
  token: varchar("token", { length: 64 }).notNull().unique(),            // 민증 고유 토큰
  name: varchar("name", { length: 100 }).notNull(),
  registration: varchar("registration", { length: 20 }).notNull(),       // 주민등록번호
  address: text("address").notNull(),
  dateCreated: varchar("dateCreated", { length: 20 }).notNull(),         // 민증 발급일자
  area: varchar("area", { length: 100 }).notNull(),                      // 발급 지역
  imgUrl: text("imgUrl").notNull(),                                       // S3 이미지 URL
  imgKey: text("imgKey").notNull(),                                       // S3 이미지 키
  registeredAt: date("registeredAt").notNull(),                           // 등록일
  expirationDate: date("expirationDate").notNull(),                       // 만료일
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type IdCard = typeof idCards.$inferSelect;
export type InsertIdCard = typeof idCards.$inferInsert;

// 서버 설정 (공지사항 등)
export const serverConfig = mysqlTable("serverConfig", {
  id: int("id").autoincrement().primaryKey(),
  notice: text("notice").default("").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ServerConfig = typeof serverConfig.$inferSelect;

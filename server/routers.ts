import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import {
  getAdminByToken,
  getAllAdmins,
  createAdmin,
  deleteAdmin,
  getIdCardByToken,
  getIdCardsByEnrollmentToken,
  getAllIdCards,
  createIdCard,
  updateIdCard,
  deleteIdCard,
  getServerConfig,
  updateNotice,
} from "./db";
import { storagePut } from "./storage";

// ─── 권한 헬퍼 ─────────────────────────────────────────────────────────────────

async function requireAdmin(token: string) {
  const admin = await getAdminByToken(token);
  if (!admin) throw new TRPCError({ code: "UNAUTHORIZED", message: "유효하지 않은 토큰입니다" });
  return admin;
}

async function requireSuperAdmin(token: string) {
  const admin = await requireAdmin(token);
  if (admin.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "총관리자 권한이 필요합니다" });
  return admin;
}

// ─── 앱 라우터 ─────────────────────────────────────────────────────────────────

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── 민증 조회 (공개) ──────────────────────────────────────────────────────────
  idCard: router({
    getByToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const card = await getIdCardByToken(input.token);
        if (!card) throw new TRPCError({ code: "NOT_FOUND", message: "민증을 찾을 수 없습니다" });

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const expDate = new Date(card.expirationDate);
        const regDate = new Date(card.registeredAt);
        const remaining = Math.floor((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        return { card, remaining };
      }),

    // 만료일 확인
    checkExpiry: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const card = await getIdCardByToken(input.token);
        if (!card) throw new TRPCError({ code: "NOT_FOUND", message: "민증을 찾을 수 없습니다" });

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const expDate = new Date(card.expirationDate);
        const regDate = new Date(card.registeredAt);
        const remaining = Math.floor((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        return {
          name: card.name,
          registeredAt: card.registeredAt,
          expirationDate: card.expirationDate,
          remaining,
        };
      }),
  }),

  // ─── 관리자 (토큰 기반) ────────────────────────────────────────────────────────
  admin: router({
    // 관리자 토큰 검증
    verify: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const admin = await getAdminByToken(input.token);
        if (!admin) throw new TRPCError({ code: "UNAUTHORIZED", message: "유효하지 않은 토큰입니다" });
        return { admin };
      }),

    // 내 민증 목록 조회
    getMyIdCards: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        await requireAdmin(input.token);
        const cards = await getIdCardsByEnrollmentToken(input.token);
        return { cards };
      }),

    // 전체 관리자 목록 (슈퍼 어드민만)
    getAllAdmins: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        await requireSuperAdmin(input.token);
        const adminList = await getAllAdmins();
        return { admins: adminList };
      }),

    // 공지사항 조회
    getNotice: publicProcedure
      .query(async () => {
        const config = await getServerConfig();
        return { notice: config?.notice ?? "" };
      }),

    // 총판 생성 (슈퍼 어드민만)
    createAdmin: publicProcedure
      .input(z.object({
        adminToken: z.string(),
        newToken: z.string(),
        adminId: z.string(),
        role: z.enum(["admin", "distributor"]),
      }))
      .mutation(async ({ input }) => {
        await requireSuperAdmin(input.adminToken);
        await createAdmin({
          token: input.newToken,
          adminId: input.adminId,
          role: input.role,
        });
        return { success: true };
      }),

    // 총판 삭제 (슈퍼 어드민만)
    deleteAdmin: publicProcedure
      .input(z.object({ adminToken: z.string(), targetToken: z.string() }))
      .mutation(async ({ input }) => {
        await requireSuperAdmin(input.adminToken);
        if (input.adminToken === input.targetToken) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "본인 토큰은 삭제할 수 없습니다" });
        }
        await deleteAdmin(input.targetToken);
        return { success: true };
      }),

    // 공지사항 저장 (슈퍼 어드민만)
    saveNotice: publicProcedure
      .input(z.object({ adminToken: z.string(), notice: z.string() }))
      .mutation(async ({ input }) => {
        await requireSuperAdmin(input.adminToken);
        await updateNotice(input.notice);
        return { success: true };
      }),

    // 민증 삭제 (관리자/총판)
    deleteIdCard: publicProcedure
      .input(z.object({ adminToken: z.string(), cardToken: z.string() }))
      .mutation(async ({ input }) => {
        const admin = await requireAdmin(input.adminToken);
        const card = await getIdCardByToken(input.cardToken);
        if (!card) throw new TRPCError({ code: "NOT_FOUND", message: "민증을 찾을 수 없습니다" });
        // 슈퍼 어드민이거나 본인이 발급한 민증만 삭제 가능
        if (admin.role !== "admin" && card.enrollmentToken !== input.adminToken) {
          throw new TRPCError({ code: "FORBIDDEN", message: "권한이 없습니다" });
        }
        await deleteIdCard(input.cardToken);
        return { success: true };
      }),

    // 민증 수정 (관리자/총판)
    updateIdCard: publicProcedure
      .input(z.object({
        adminToken: z.string(),
        cardToken: z.string(),
        name: z.string(),
        registration: z.string(),
        address: z.string(),
        dateCreated: z.string(),
        area: z.string(),
        expirationDate: z.string(),
      }))
      .mutation(async ({ input }) => {
        const admin = await requireAdmin(input.adminToken);
        const card = await getIdCardByToken(input.cardToken);
        if (!card) throw new TRPCError({ code: "NOT_FOUND", message: "민증을 찾을 수 없습니다" });
        if (admin.role !== "admin" && card.enrollmentToken !== input.adminToken) {
          throw new TRPCError({ code: "FORBIDDEN", message: "권한이 없습니다" });
        }
        await updateIdCard(input.cardToken, {
          name: input.name,
          registration: input.registration,
          address: input.address,
          dateCreated: input.dateCreated,
          area: input.area,
          expirationDate: new Date(input.expirationDate + 'T00:00:00Z'),
        });
        return { success: true };
      }),
  }),

  // ─── 파일 업로드 (이미지) ──────────────────────────────────────────────────────
  upload: router({
    // presigned URL 요청 (프론트에서 직접 S3 업로드)
    getUploadUrl: publicProcedure
      .input(z.object({
        adminToken: z.string(),
        filename: z.string(),
        contentType: z.string(),
      }))
      .mutation(async ({ input }) => {
        await requireAdmin(input.adminToken);
        const ext = input.filename.split('.').pop() ?? 'jpg';
        const key = `id-photos/${nanoid()}.${ext}`;
        return { key, contentType: input.contentType };
      }),

    // 민증 생성 (이미지 업로드 후 호출)
    createIdCard: publicProcedure
      .input(z.object({
        adminToken: z.string(),
        name: z.string(),
        registration: z.string(),
        address: z.string(),
        dateCreated: z.string(),
        area: z.string(),
        expirationDays: z.number().int().positive(),
        imgBase64: z.string(),
        imgFilename: z.string(),
        imgContentType: z.string(),
      }))
      .mutation(async ({ input }) => {
        await requireAdmin(input.adminToken);

        // base64 → Buffer → S3 업로드
        const buffer = Buffer.from(input.imgBase64, "base64");
        const ext = input.imgFilename.split('.').pop() ?? 'jpg';
        const key = `id-photos/${nanoid()}.${ext}`;
        const { url } = await storagePut(key, buffer, input.imgContentType);

        const today = new Date();
        const expDate = new Date(today);
        expDate.setDate(expDate.getDate() + input.expirationDays);

        const token = nanoid(40);
        const registeredAt = new Date(today.toISOString().split('T')[0] + 'T00:00:00Z');
        const expirationDate = new Date(expDate.toISOString().split('T')[0] + 'T00:00:00Z');

        await createIdCard({
          enrollmentToken: input.adminToken,
          token,
          name: input.name,
          registration: input.registration,
          address: input.address,
          dateCreated: input.dateCreated,
          area: input.area,
          imgUrl: url,
          imgKey: key,
          registeredAt,
          expirationDate,
        });

        return { success: true, token };
      }),
  }),
});

export type AppRouter = typeof appRouter;

import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import type { TrpcContext } from "./_core/context";

// DB 모듈 모킹
vi.mock("./db", () => ({
  getAdminByToken: vi.fn(),
  getAllAdmins: vi.fn(),
  createAdmin: vi.fn(),
  deleteAdmin: vi.fn(),
  getIdCardByToken: vi.fn(),
  getIdCardsByEnrollmentToken: vi.fn(),
  getAllIdCards: vi.fn(),
  createIdCard: vi.fn(),
  updateIdCard: vi.fn(),
  deleteIdCard: vi.fn(),
  getServerConfig: vi.fn(),
  updateNotice: vi.fn(),
}));

// storage 모킹
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ url: "https://cdn.example.com/test.jpg", key: "test.jpg" }),
}));

import * as db from "./db";
import { appRouter } from "./routers";

function createPublicCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

const mockAdmin = {
  id: 1,
  token: "admin-token-123",
  adminId: "admin001",
  role: "admin" as const,
  createdAt: new Date(),
};

const mockDistributor = {
  id: 2,
  token: "dist-token-456",
  adminId: "dist001",
  role: "distributor" as const,
  createdAt: new Date(),
};

const mockCard = {
  id: 1,
  enrollmentToken: "admin-token-123",
  token: "card-token-789",
  name: "홍길동",
  registration: "900101-1234567",
  address: "서울특별시 강남구 테헤란로 123",
  dateCreated: "2021.01.01",
  area: "서울특별시 강남구청장",
  imgUrl: "https://cdn.example.com/photo.jpg",
  imgKey: "id-photos/photo.jpg",
  registeredAt: new Date("2024-01-01"),
  expirationDate: new Date("2099-12-31"),
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("idCard.getByToken", () => {
  beforeEach(() => vi.clearAllMocks());

  it("유효한 토큰으로 민증 조회 성공", async () => {
    vi.mocked(db.getIdCardByToken).mockResolvedValue(mockCard);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.idCard.getByToken({ token: "card-token-789" });
    expect(result.card.name).toBe("홍길동");
    expect(result.remaining).toBeGreaterThan(0);
  });

  it("존재하지 않는 토큰으로 조회 시 NOT_FOUND 에러", async () => {
    vi.mocked(db.getIdCardByToken).mockResolvedValue(null);
    const caller = appRouter.createCaller(createPublicCtx());
    await expect(caller.idCard.getByToken({ token: "invalid-token" }))
      .rejects.toThrow(TRPCError);
  });

  it("만료된 민증 조회 시 remaining이 0 이하", async () => {
    const expiredCard = { ...mockCard, expirationDate: new Date("2020-01-01") };
    vi.mocked(db.getIdCardByToken).mockResolvedValue(expiredCard);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.idCard.getByToken({ token: "card-token-789" });
    expect(result.remaining).toBeLessThanOrEqual(0);
  });
});

describe("idCard.checkExpiry", () => {
  beforeEach(() => vi.clearAllMocks());

  it("만료일 정보 조회 성공", async () => {
    vi.mocked(db.getIdCardByToken).mockResolvedValue(mockCard);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.idCard.checkExpiry({ token: "card-token-789" });
    expect(result.name).toBe("홍길동");
    expect(result.remaining).toBeGreaterThan(0);
  });
});

describe("admin.verify", () => {
  beforeEach(() => vi.clearAllMocks());

  it("유효한 관리자 토큰 검증 성공", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockAdmin);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.admin.verify({ token: "admin-token-123" });
    expect(result.admin.role).toBe("admin");
  });

  it("유효하지 않은 토큰으로 UNAUTHORIZED 에러", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(null);
    const caller = appRouter.createCaller(createPublicCtx());
    await expect(caller.admin.verify({ token: "invalid" }))
      .rejects.toThrow(TRPCError);
  });
});

describe("admin.createAdmin", () => {
  beforeEach(() => vi.clearAllMocks());

  it("슈퍼 어드민이 총판 생성 성공", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockAdmin);
    vi.mocked(db.createAdmin).mockResolvedValue(true);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.admin.createAdmin({
      adminToken: "admin-token-123",
      newToken: "new-token-999",
      adminId: "newdist",
      role: "distributor",
    });
    expect(result.success).toBe(true);
  });

  it("총판 권한으로 총판 생성 시 FORBIDDEN 에러", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockDistributor);
    const caller = appRouter.createCaller(createPublicCtx());
    await expect(caller.admin.createAdmin({
      adminToken: "dist-token-456",
      newToken: "new-token-999",
      adminId: "newdist",
      role: "distributor",
    })).rejects.toThrow(TRPCError);
  });
});

describe("admin.deleteAdmin", () => {
  beforeEach(() => vi.clearAllMocks());

  it("본인 토큰 삭제 시 BAD_REQUEST 에러", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockAdmin);
    const caller = appRouter.createCaller(createPublicCtx());
    await expect(caller.admin.deleteAdmin({
      adminToken: "admin-token-123",
      targetToken: "admin-token-123",
    })).rejects.toThrow(TRPCError);
  });

  it("다른 총판 삭제 성공", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockAdmin);
    vi.mocked(db.deleteAdmin).mockResolvedValue(true);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.admin.deleteAdmin({
      adminToken: "admin-token-123",
      targetToken: "dist-token-456",
    });
    expect(result.success).toBe(true);
  });
});

describe("admin.deleteIdCard", () => {
  beforeEach(() => vi.clearAllMocks());

  it("관리자가 민증 삭제 성공", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockAdmin);
    vi.mocked(db.getIdCardByToken).mockResolvedValue(mockCard);
    vi.mocked(db.deleteIdCard).mockResolvedValue(mockCard);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.admin.deleteIdCard({
      adminToken: "admin-token-123",
      cardToken: "card-token-789",
    });
    expect(result.success).toBe(true);
  });

  it("총판이 타인의 민증 삭제 시 FORBIDDEN 에러", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockDistributor);
    vi.mocked(db.getIdCardByToken).mockResolvedValue({ ...mockCard, enrollmentToken: "other-token" });
    const caller = appRouter.createCaller(createPublicCtx());
    await expect(caller.admin.deleteIdCard({
      adminToken: "dist-token-456",
      cardToken: "card-token-789",
    })).rejects.toThrow(TRPCError);
  });
});

describe("admin.saveNotice", () => {
  beforeEach(() => vi.clearAllMocks());

  it("슈퍼 어드민이 공지 저장 성공", async () => {
    vi.mocked(db.getAdminByToken).mockResolvedValue(mockAdmin);
    vi.mocked(db.updateNotice).mockResolvedValue(true);
    const caller = appRouter.createCaller(createPublicCtx());
    const result = await caller.admin.saveNotice({
      adminToken: "admin-token-123",
      notice: "공지사항 테스트",
    });
    expect(result.success).toBe(true);
  });
});

describe("auth.logout", () => {
  it("로그아웃 시 쿠키 삭제 및 success 반환", async () => {
    const ctx = createPublicCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result.success).toBe(true);
  });
});

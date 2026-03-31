import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { nanoid } from "nanoid";

const ICON_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663498433791/k8cgaGeKRxQx5EMLcQYMs2/icon_67e30aad.png";

export default function AdminPage() {
  const [, navigate] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") ?? "";

  const [noticeText, setNoticeText] = useState("");
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [newAdminId, setNewAdminId] = useState("");
  const [newAdminToken, setNewAdminToken] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<"admin" | "distributor">("distributor");
  const [activeTab, setActiveTab] = useState<"cards" | "admins" | "notice">("cards");

  const { data: adminData, isLoading: adminLoading, error: adminError } = trpc.admin.verify.useQuery(
    { token },
    { enabled: !!token, retry: false }
  );

  const { data: cardsData, refetch: refetchCards } = trpc.admin.getMyIdCards.useQuery(
    { token },
    { enabled: !!token }
  );

  const { data: adminsData, refetch: refetchAdmins } = trpc.admin.getAllAdmins.useQuery(
    { token },
    { enabled: !!token && adminData?.admin.role === "admin" }
  );

  const { data: noticeData } = trpc.admin.getNotice.useQuery();
  // noticeData 로드 시 textarea 초기화
  const [noticeInit, setNoticeInit] = useState(false);
  if (noticeData && !noticeInit) {
    setNoticeText(noticeData.notice);
    setNoticeInit(true);
  }

  const utils = trpc.useUtils();

  const deleteCardMutation = trpc.admin.deleteIdCard.useMutation({
    onSuccess: () => { toast.success("민증이 삭제되었습니다"); refetchCards(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteAdminMutation = trpc.admin.deleteAdmin.useMutation({
    onSuccess: () => { toast.success("총판이 삭제되었습니다"); refetchAdmins(); },
    onError: (e) => toast.error(e.message),
  });

  const createAdminMutation = trpc.admin.createAdmin.useMutation({
    onSuccess: () => {
      toast.success("총판이 생성되었습니다");
      setShowCreateAdmin(false);
      setNewAdminId("");
      setNewAdminToken("");
      refetchAdmins();
    },
    onError: (e) => toast.error(e.message),
  });

  const saveNoticeMutation = trpc.admin.saveNotice.useMutation({
    onSuccess: () => toast.success("공지사항이 저장되었습니다"),
    onError: (e) => toast.error(e.message),
  });

  if (!token) return <ErrorView message="토큰이 필요합니다" />;
  if (adminLoading) return <LoadingView />;
  if (adminError || !adminData) return <ErrorView message={adminError?.message ?? "권한이 없습니다"} />;

  const isAdmin = adminData.admin.role === "admin";
  const cards = cardsData?.cards ?? [];
  const adminList = adminsData?.admins ?? [];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--ios-bg)" }}>
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={ICON_URL} alt="로고" className="w-7 h-7" />
            <div>
              <h1 className="text-base font-bold text-gray-900">관리자 페이지</h1>
              <p className="text-xs text-gray-400">{isAdmin ? "총관리자" : "총판"} · {adminData.admin.adminId}</p>
            </div>
          </div>
          <button
            onClick={() => navigate(`/create?token=${token}`)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-all active:scale-95"
            style={{ background: "var(--ios-blue)" }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            민증 생성
          </button>
        </div>

        {/* 탭 */}
        <div className="flex gap-1 mt-3 bg-gray-100 rounded-xl p-1">
          {[
            { key: "cards", label: `민증 목록 (${cards.length})` },
            ...(isAdmin ? [{ key: "admins", label: `총판 관리 (${adminList.length})` }] : []),
            ...(isAdmin ? [{ key: "notice", label: "공지사항" }] : []),
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === tab.key ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 py-4 overflow-y-auto pb-8">
        {/* 민증 목록 */}
        {activeTab === "cards" && (
          <div className="space-y-3">
            {cards.length === 0 ? (
              <EmptyState message="등록된 민증이 없습니다" />
            ) : (
              cards.map((card) => {
                const today = new Date(); today.setHours(0,0,0,0);
                const exp = new Date(card.expirationDate);
                const remaining = Math.floor((exp.getTime() - today.getTime()) / (1000*60*60*24));
                const isExpired = remaining <= 0;
                const isWarning = remaining > 0 && remaining <= 7;

                return (
                  <div key={card.id} className="ios-card p-4">
                    <div className="flex items-start gap-3">
                      <img
                        src={card.imgUrl}
                        alt={card.name}
                        className="w-14 h-18 object-cover rounded-lg border border-gray-100 flex-shrink-0"
                        style={{ height: "72px", objectPosition: "top" }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="font-bold text-gray-900">{card.name}</h3>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            isExpired ? "bg-red-100 text-red-600" :
                            isWarning ? "bg-orange-100 text-orange-600" :
                            "bg-green-100 text-green-600"
                          }`}>
                            {isExpired ? "만료됨" : isWarning ? `D-${remaining}` : `D-${remaining}`}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mb-0.5">{card.registration}</p>
                        <p className="text-xs text-gray-400 truncate">{card.address}</p>
                        <p className="text-xs text-gray-400 mt-1">만료: {typeof card.expirationDate === "string" ? card.expirationDate : new Date(card.expirationDate).toISOString().split("T")[0]}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => navigate(`/edit?token=${token}&user_token=${card.token}`)}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors active:scale-95"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => {
                          const url = `${window.location.origin}/?token=${card.token}`;
                          navigator.clipboard.writeText(url);
                          toast.success("링크가 복사되었습니다");
                        }}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors active:scale-95"
                      >
                        링크 복사
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`${card.name}의 민증을 삭제하시겠습니까?`)) {
                            deleteCardMutation.mutate({ adminToken: token, cardToken: card.token });
                          }
                        }}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors active:scale-95"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 총판 관리 */}
        {activeTab === "admins" && isAdmin && (
          <div className="space-y-3">
            <button
              onClick={() => {
                setShowCreateAdmin(true);
                setNewAdminToken(nanoid(20));
              }}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all active:scale-95"
              style={{ background: "var(--ios-blue)" }}
            >
              + 새 총판 추가
            </button>

            {showCreateAdmin && (
              <div className="ios-card p-4 animate-fade-in">
                <h3 className="font-bold text-gray-900 mb-3">새 총판 생성</h3>
                <div className="space-y-2">
                  <div>
                    <label className="text-xs text-gray-500 font-medium mb-1 block">총판 ID</label>
                    <input
                      value={newAdminId}
                      onChange={(e) => setNewAdminId(e.target.value)}
                      placeholder="총판 ID 입력"
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 font-medium mb-1 block">토큰 (자동 생성)</label>
                    <div className="flex gap-2">
                      <input
                        value={newAdminToken}
                        onChange={(e) => setNewAdminToken(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
                      />
                      <button
                        onClick={() => setNewAdminToken(nanoid(20))}
                        className="px-3 py-2 rounded-xl bg-gray-100 text-xs font-medium hover:bg-gray-200 transition-colors"
                      >
                        재생성
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 font-medium mb-1 block">권한</label>
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                    >
                      <option value="distributor">총판</option>
                      <option value="admin">관리자</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => setShowCreateAdmin(false)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                  >
                    취소
                  </button>
                  <button
                    onClick={() => {
                      if (!newAdminId.trim() || !newAdminToken.trim()) {
                        toast.error("ID와 토큰을 입력해주세요");
                        return;
                      }
                      createAdminMutation.mutate({
                        adminToken: token,
                        newToken: newAdminToken,
                        adminId: newAdminId,
                        role: newAdminRole,
                      });
                    }}
                    disabled={createAdminMutation.isPending}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all active:scale-95 disabled:opacity-60"
                    style={{ background: "var(--ios-blue)" }}
                  >
                    {createAdminMutation.isPending ? "생성 중..." : "생성"}
                  </button>
                </div>
              </div>
            )}

            {adminList.length === 0 ? (
              <EmptyState message="등록된 총판이 없습니다" />
            ) : (
              adminList.map((admin) => (
                <div key={admin.id} className="ios-card p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-gray-900">{admin.adminId}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          admin.role === "admin" ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-600"
                        }`}>
                          {admin.role === "admin" ? "관리자" : "총판"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 font-mono">{admin.token}</p>
                    </div>
                    {admin.token !== token && (
                      <button
                        onClick={() => {
                          if (confirm(`${admin.adminId} 총판을 삭제하시겠습니까?`)) {
                            deleteAdminMutation.mutate({ adminToken: token, targetToken: admin.token });
                          }
                        }}
                        className="p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors active:scale-95"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/admin?token=${admin.token}`;
                        navigator.clipboard.writeText(url);
                        toast.success("관리자 링크가 복사되었습니다");
                      }}
                      className="text-xs text-blue-500 font-medium hover:text-blue-700"
                    >
                      관리자 링크 복사
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* 공지사항 */}
        {activeTab === "notice" && isAdmin && (
          <div className="ios-card p-4">
            <h3 className="font-bold text-gray-900 mb-3">공지사항 설정</h3>
            <textarea
              value={noticeText}
              onChange={(e) => setNoticeText(e.target.value)}
              placeholder="공지사항 내용을 입력하세요..."
              rows={6}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
            />
            <button
              onClick={() => saveNoticeMutation.mutate({ adminToken: token, notice: noticeText })}
              disabled={saveNoticeMutation.isPending}
              className="w-full mt-3 py-3 rounded-xl text-sm font-semibold text-white transition-all active:scale-95 disabled:opacity-60"
              style={{ background: "var(--ios-blue)" }}
            >
              {saveNoticeMutation.isPending ? "저장 중..." : "저장"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="ios-card p-8 text-center">
      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} className="text-gray-400">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </div>
      <p className="text-sm text-gray-400">{message}</p>
    </div>
  );
}

function LoadingView() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--ios-bg)" }}>
      <div className="text-center">
        <div className="w-10 h-10 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-500">불러오는 중...</p>
      </div>
    </div>
  );
}

function ErrorView({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--ios-bg)" }}>
      <div className="ios-card w-full max-w-sm p-6 text-center">
        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="text-red-500">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">접근 불가</h2>
        <p className="text-sm text-gray-500">{message}</p>
      </div>
    </div>
  );
}

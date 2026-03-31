import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function EditPage() {
  const [, navigate] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") ?? "";
  const userToken = params.get("user_token") ?? "";

  const [name, setName] = useState("");
  const [registration, setRegistration] = useState("");
  const [address, setAddress] = useState("");
  const [dateCreated, setDateCreated] = useState("");
  const [area, setArea] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [initialized, setInitialized] = useState(false);

  const { data: adminData, error: adminError } = trpc.admin.verify.useQuery(
    { token },
    { enabled: !!token, retry: false }
  );

  const { data: cardData, isLoading: cardLoading, error: cardError } = trpc.idCard.getByToken.useQuery(
    { token: userToken },
    { enabled: !!userToken, retry: false }
  );

  useEffect(() => {
    if (cardData && !initialized) {
      const card = cardData.card;
      setName(card.name);
      setRegistration(card.registration);
      setAddress(card.address);
      setDateCreated(card.dateCreated);
      setArea(card.area);
      const expStr = typeof card.expirationDate === "string"
        ? card.expirationDate
        : new Date(card.expirationDate).toISOString().split("T")[0];
      setExpirationDate(expStr);
      setInitialized(true);
    }
  }, [cardData, initialized]);

  const updateMutation = trpc.admin.updateIdCard.useMutation({
    onSuccess: () => {
      toast.success("민증 정보가 수정되었습니다");
      setTimeout(() => navigate(`/admin?token=${token}`), 1000);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.admin.deleteIdCard.useMutation({
    onSuccess: () => {
      toast.success("민증이 삭제되었습니다");
      navigate(`/admin?token=${token}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !registration || !address || !dateCreated || !area || !expirationDate) {
      toast.error("모든 정보를 입력해주세요");
      return;
    }
    updateMutation.mutate({
      adminToken: token,
      cardToken: userToken,
      name,
      registration,
      address,
      dateCreated,
      area,
      expirationDate,
    });
  };

  const handleDelete = () => {
    if (!confirm("이 민증을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) return;
    deleteMutation.mutate({ adminToken: token, cardToken: userToken });
  };

  if (!token || !userToken) return <ErrorView message="토큰이 필요합니다" />;
  if (adminError) return <ErrorView message={adminError.message} />;
  if (cardLoading) return <LoadingView />;
  if (cardError || !cardData) return <ErrorView message={cardError?.message ?? "민증을 찾을 수 없습니다"} />;

  const card = cardData.card;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--ios-bg)" }}>
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(`/admin?token=${token}`)}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors active:scale-95"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-lg font-bold text-gray-900">민증 수정</h1>
          </div>
          <button
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors active:scale-95 disabled:opacity-60"
          >
            삭제
          </button>
        </div>
      </div>

      {/* Current Photo Preview */}
      <div className="px-4 pt-4">
        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-3">현재 증명사진</h2>
          <div className="flex items-center gap-4">
            <img
              src={card.imgUrl}
              alt="현재 증명사진"
              className="w-20 h-26 object-cover rounded-xl border border-gray-100 flex-shrink-0"
              style={{ height: "104px", objectPosition: "top" }}
            />
            <div>
              <p className="text-sm font-bold text-gray-900">{card.name}</p>
              <p className="text-xs text-gray-500 mt-1">{card.registration}</p>
              <p className="text-xs text-gray-400 mt-1 truncate max-w-[180px]">{card.address}</p>
              <div className="mt-2">
                <a
                  href={`${window.location.origin}/?token=${card.token}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-500 font-medium hover:text-blue-700"
                >
                  민증 보기 →
                </a>
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-3 text-center">※ 사진 변경은 민증 삭제 후 재생성이 필요합니다</p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex-1 px-4 py-4 space-y-4 pb-8">
        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-3">개인정보 수정</h2>
          <div className="space-y-3">
            <FormField label="이름" value={name} onChange={setName} placeholder="이름" />
            <FormField label="주민등록번호" value={registration} onChange={setRegistration} placeholder="주민등록번호" />
            <FormField label="주소" value={address} onChange={setAddress} placeholder="주소" multiline />
            <FormField label="주민등록 발급일자" value={dateCreated} onChange={setDateCreated} placeholder="예: 2021.10.15" />
            <FormField label="발급 기관" value={area} onChange={setArea} placeholder="예: 서울특별시 강남구청장" />
          </div>
        </div>

        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-3">만료일 수정</h2>
          <FormField label="만료일 (YYYY-MM-DD)" value={expirationDate} onChange={setExpirationDate} placeholder="예: 2025-12-31" type="date" />
        </div>

        {/* 토큰 정보 */}
        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-2">민증 토큰</h2>
          <p className="text-xs text-gray-400 font-mono break-all">{card.token}</p>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/?token=${card.token}`);
              toast.success("링크가 복사되었습니다");
            }}
            className="mt-2 text-xs text-blue-500 font-medium hover:text-blue-700"
          >
            민증 링크 복사
          </button>
        </div>

        <div className="px-1">
          <p className="text-xs text-red-500 font-medium text-center">⚠️ 잘못된 정보로 인한 오류는 수정이 어렵습니다.</p>
        </div>

        <button
          type="submit"
          disabled={updateMutation.isPending}
          className="w-full py-4 rounded-2xl text-base font-bold text-white transition-all active:scale-98 disabled:opacity-60"
          style={{ background: "var(--ios-blue)" }}
        >
          {updateMutation.isPending ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              저장 중...
            </span>
          ) : "저장"}
        </button>
      </form>
    </div>
  );
}

function FormField({
  label, placeholder, value, onChange, multiline, type
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  type?: string;
}) {
  const cls = "w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-gray-50";
  return (
    <div>
      <label className="text-xs text-gray-500 font-medium mb-1 block">{label}</label>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={2}
          className={`${cls} resize-none`}
        />
      ) : (
        <input
          type={type ?? "text"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cls}
        />
      )}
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

import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function CreatePage() {
  const [, navigate] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") ?? "";

  const [name, setName] = useState("");
  const [registration, setRegistration] = useState("");
  const [address, setAddress] = useState("");
  const [dateCreated, setDateCreated] = useState("");
  const [area, setArea] = useState("");
  const [expirationDays, setExpirationDays] = useState("30");
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: adminData, isLoading: adminLoading, error: adminError } = trpc.admin.verify.useQuery(
    { token },
    { enabled: !!token, retry: false }
  );

  const createMutation = trpc.upload.createIdCard.useMutation({
    onSuccess: (data) => {
      toast.success("민증이 생성되었습니다!");
      const url = `${window.location.origin}/?token=${data.token}`;
      navigator.clipboard.writeText(url).catch(() => {});
      toast.info("민증 링크가 클립보드에 복사되었습니다");
      setTimeout(() => navigate(`/admin?token=${token}`), 1500);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("파일 크기는 5MB 이하여야 합니다");
      return;
    }
    setImgFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImgPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgFile) { toast.error("증명사진을 업로드해주세요"); return; }
    if (!name || !registration || !address || !dateCreated || !area || !expirationDays) {
      toast.error("모든 정보를 입력해주세요");
      return;
    }
    const days = parseInt(expirationDays);
    if (isNaN(days) || days <= 0) { toast.error("만료일을 올바르게 입력해주세요"); return; }

    // File → base64
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = (ev.target?.result as string).split(",")[1];
      createMutation.mutate({
        adminToken: token,
        name,
        registration,
        address,
        dateCreated,
        area,
        expirationDays: days,
        imgBase64: base64,
        imgFilename: imgFile.name,
        imgContentType: imgFile.type || "image/jpeg",
      });
    };
    reader.readAsDataURL(imgFile);
  };

  if (!token) return <ErrorView message="토큰이 필요합니다" />;
  if (adminLoading) return <LoadingView />;
  if (adminError || !adminData) return <ErrorView message={adminError?.message ?? "권한이 없습니다"} />;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--ios-bg)" }}>
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 pt-12 pb-3 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/admin?token=${token}`)}
            className="p-2 rounded-full hover:bg-gray-100 transition-colors active:scale-95"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-lg font-bold text-gray-900">민증 생성</h1>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex-1 px-4 py-4 space-y-4 pb-8">
        {/* 증명사진 업로드 */}
        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-3">증명사진</h2>
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-6 cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-all active:scale-98"
          >
            {imgPreview ? (
              <img src={imgPreview} alt="미리보기" className="w-28 h-36 object-cover rounded-xl" style={{ objectPosition: "top" }} />
            ) : (
              <>
                <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} className="text-gray-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className="text-sm text-gray-500 font-medium">사진 업로드</p>
                <p className="text-xs text-gray-400 mt-1">3.5cm × 4.5cm 비율 권장</p>
              </>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          {imgPreview && (
            <button
              type="button"
              onClick={() => { setImgFile(null); setImgPreview(null); }}
              className="w-full mt-2 py-2 text-xs text-red-500 font-medium hover:text-red-700"
            >
              사진 제거
            </button>
          )}
        </div>

        {/* 개인정보 */}
        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-3">개인정보</h2>
          <div className="space-y-3">
            <FormField label="이름" placeholder="예: 홍길동" value={name} onChange={setName} />
            <FormField label="주민등록번호" placeholder="예: 000902-3631911" value={registration} onChange={setRegistration} />
            <FormField label="주소" placeholder="예: 서울특별시 강남구 테헤란로 123" value={address} onChange={setAddress} multiline />
            <FormField label="주민등록 발급일자" placeholder="예: 2021.10.15" value={dateCreated} onChange={setDateCreated} />
            <FormField label="발급 기관" placeholder="예: 서울특별시 강남구청장" value={area} onChange={setArea} />
          </div>
        </div>

        {/* 만료일 */}
        <div className="ios-card p-4">
          <h2 className="text-sm font-bold text-gray-700 mb-3">만료일 설정</h2>
          <FormField label="만료일 (일 수)" placeholder="예: 30" value={expirationDays} onChange={setExpirationDays} type="number" />
          <p className="text-xs text-gray-400 mt-2">오늘부터 입력한 일 수 후에 만료됩니다</p>
        </div>

        {/* 주의사항 */}
        <div className="px-1">
          <p className="text-xs text-red-500 font-medium text-center">⚠️ 잘못된 정보로 인한 오류는 수정이 어렵습니다. 정확히 입력해주세요.</p>
        </div>

        {/* 제출 버튼 */}
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full py-4 rounded-2xl text-base font-bold text-white transition-all active:scale-98 disabled:opacity-60"
          style={{ background: "var(--ios-blue)" }}
        >
          {createMutation.isPending ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              생성 중...
            </span>
          ) : "민증 생성"}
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

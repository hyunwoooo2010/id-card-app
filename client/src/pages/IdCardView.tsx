import { useEffect, useState, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import QRCode from "qrcode";

const ICON_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663498433791/k8cgaGeKRxQx5EMLcQYMs2/icon_67e30aad.png";
const QR_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function randomQrCode() {
  let result = "";
  for (let i = 0; i < 54; i++) result += QR_CHARS[Math.floor(Math.random() * QR_CHARS.length)];
  return result;
}

async function generateQrDataUrl(code: string): Promise<string> {
  try {
    return await QRCode.toDataURL(code, { width: 300, margin: 1, color: { dark: "#000000", light: "#FFFFFF" } });
  } catch (err) {
    console.error("QR코드 생성 실패:", err);
    return "";
  }
}

export default function IdCardView() {
  const [location] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") ?? "";
  const isCheck = params.get("check") !== null;

  const [showDetail, setShowDetail] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [qrCode, setQrCode] = useState(randomQrCode());
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const countdownRef = useRef(30);

  const { data, isLoading, error } = trpc.idCard.getByToken.useQuery(
    { token },
    { enabled: !!token && !isCheck, retry: false }
  );
  const { data: expiryData, isLoading: expiryLoading, error: expiryError } = trpc.idCard.checkExpiry.useQuery(
    { token },
    { enabled: !!token && isCheck, retry: false }
  );

  // QR 코드 30초 갱신
  useEffect(() => {
    if (isCheck) return;
    const generateQr = async () => {
      const newQr = randomQrCode();
      const dataUrl = await generateQrDataUrl(newQr);
      setQrCode(newQr);
      setQrDataUrl(dataUrl);
    };
    generateQr();
    const interval = setInterval(() => {
      countdownRef.current -= 1;
      setCountdown(countdownRef.current);
      if (countdownRef.current <= 0) {
        generateQr();
        countdownRef.current = 30;
        setCountdown(30);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isCheck]);

  // 만료일 확인 페이지
  if (isCheck) {
    if (expiryLoading) return <LoadingScreen />;
    if (expiryError || !expiryData) return <ErrorScreen message={expiryError?.message ?? "오류가 발생했습니다"} />;
    return <ExpiryView data={expiryData} />;
  }

  if (!token) return <ErrorScreen message="토큰이 필요합니다" />;
  if (isLoading) return <LoadingScreen />;
  if (error || !data) return <ErrorScreen message={error?.message ?? "민증을 찾을 수 없습니다"} />;

  const { card, remaining } = data;

  if (remaining <= 0) return <ErrorScreen message="만료된 민증입니다. 연장해 주세요." />;

  const regParts = card.registration.split("-");
  const birthDisplay = regParts[0]
    ? `${regParts[0].slice(0, 2)}.${regParts[0].slice(2, 4)}.${regParts[0].slice(4)}`
    : card.registration;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--ios-bg)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-12 pb-3 bg-white border-b border-gray-100">
        <div className="flex items-center gap-2">
          <img src={ICON_URL} alt="정부 로고" className="w-8 h-8" />
          <div className="leading-tight">
            <div className="text-[11px] font-semibold text-gray-800">주민등록증</div>
            <div className="text-[11px] font-semibold text-gray-800">모바일</div>
            <div className="text-[11px] font-semibold text-gray-800">확인서비스</div>
          </div>
        </div>
        <button className="p-2 rounded-full hover:bg-gray-100 transition-colors">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center px-4 py-4 overflow-y-auto">
        {!showDetail ? (
          // 메인 카드
          <div className="ios-card w-full max-w-sm overflow-hidden animate-fade-in">
            {/* 카드 내용 */}
            <div className="p-5 relative">
              {/* 사진 + 기본 정보 */}
              <div className="flex gap-4">
                <img
                  src={card.imgUrl}
                  alt="증명사진"
                  className="w-28 h-36 object-cover rounded-lg border border-gray-100 flex-shrink-0"
                  style={{ objectPosition: "top" }}
                />
                <div className="flex flex-col justify-start pt-1 min-w-0">
                  <h1 className="text-2xl font-bold text-gray-900 mb-1">{card.name}</h1>
                  <p className="text-sm text-gray-500 mb-1">{birthDisplay}</p>
                  <p className="text-xs text-gray-500 leading-relaxed break-words">{card.address}</p>
                </div>
              </div>

              {/* QR 코드 */}
              <div className="mt-4 flex items-center justify-between">
                <div className="flex-1">
                  {/* 프로그레스 바 */}
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-blue-600 font-medium">남은시간</span>
                    <span className="text-[10px] text-blue-600 font-medium">{countdown}초</span>
                  </div>
                  <progress
                    className="ios-progress"
                    value={countdown}
                    max={30}
                  />
                  <p className="text-[10px] text-gray-400 text-center mt-1">QR코드를 리더기에 스캔하세요</p>
                </div>
                <div className="ml-4 flex-shrink-0">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="QR코드"
                      className="w-24 h-24 rounded-lg bg-white"
                      key={qrCode}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* 상세정보 버튼 */}
            <button
              onClick={() => setShowDetail(true)}
              className="w-full py-4 text-center text-white text-sm font-semibold border-t transition-colors active:opacity-80"
              style={{ background: "var(--ios-blue)" }}
            >
              상세정보 표시
            </button>
          </div>
        ) : (
          // 상세정보 모달
          <div className="ios-card w-full max-w-sm overflow-hidden animate-slide-up">
            <div className="p-5">
              <div className="flex justify-center mb-4">
                <img
                  src={card.imgUrl}
                  alt="증명사진"
                  className="w-32 h-40 object-cover rounded-xl border border-gray-100"
                  style={{ objectPosition: "top" }}
                />
              </div>
              <h1 className="text-2xl font-bold text-center text-gray-900 mb-3">{card.name}</h1>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-500 font-medium">주민등록번호</span>
                  <span className="font-semibold text-gray-800">{card.registration}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-500 font-medium">주소</span>
                  <span className="font-semibold text-gray-800 text-right max-w-[60%]">{card.address}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-500 font-medium">발급일자</span>
                  <span className="font-semibold text-gray-800">{card.dateCreated}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-500 font-medium">발급기관</span>
                  <span className="font-semibold text-gray-800">{card.area}</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowDetail(false)}
              className="w-full py-4 flex items-center justify-center gap-2 text-sm font-semibold border-t border-gray-100 bg-gray-50 hover:bg-gray-100 transition-colors active:opacity-80"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              <span style={{ color: "var(--ios-blue)" }}>돌아가기</span>
            </button>
          </div>
        )}
      </div>

      {/* 캡처 방지 워터마크 */}
      <div
        className="fixed bottom-0 left-0 right-0 overflow-hidden py-3"
        style={{
          background: "linear-gradient(90deg, oklch(0.48 0.18 255), oklch(0.55 0.22 290))",
          zIndex: 50,
        }}
      >
        <div className="animate-marquee text-white text-xs opacity-90 font-medium">
          캡쳐방지 시스템이 작동 중입니다.&nbsp;&nbsp;&nbsp;캡쳐방지 시스템이 작동 중입니다.&nbsp;&nbsp;&nbsp;캡쳐방지 시스템이 작동 중입니다.&nbsp;&nbsp;&nbsp;캡쳐방지 시스템이 작동 중입니다.
        </div>
      </div>
    </div>
  );
}

// ─── 만료일 확인 화면 ──────────────────────────────────────────────────────────
function ExpiryView({ data }: { data: { name: string; registeredAt: string | Date; expirationDate: string | Date; remaining: number } }) {
  const regDate = typeof data.registeredAt === "string" ? data.registeredAt : new Date(data.registeredAt).toISOString().split("T")[0];
  const expDate = typeof data.expirationDate === "string" ? data.expirationDate : new Date(data.expirationDate).toISOString().split("T")[0];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: "var(--ios-bg)" }}>
      <div className="ios-card w-full max-w-sm p-6 animate-fade-in">
        <div className="text-center mb-6">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3"
            style={{ background: data.remaining > 7 ? "var(--ios-blue-light)" : "oklch(1 0.06 27)" }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
              style={{ color: data.remaining > 7 ? "var(--ios-blue)" : "var(--ios-red)" }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">{data.name} 님의 만료일 정보</h2>
        </div>
        <div className="space-y-3">
          <InfoRow label="등록 일자" value={regDate} />
          <InfoRow label="만료 일자" value={expDate} />
          <div className="flex justify-between items-center py-3 px-4 rounded-xl" style={{ background: data.remaining > 7 ? "var(--ios-blue-light)" : "oklch(1 0.06 27)" }}>
            <span className="font-semibold" style={{ color: data.remaining > 7 ? "var(--ios-blue)" : "var(--ios-red)" }}>남은 일수</span>
            <span className="text-xl font-bold" style={{ color: data.remaining > 7 ? "var(--ios-blue)" : "var(--ios-red)" }}>{data.remaining}일</span>
          </div>
        </div>
        {data.remaining <= 7 && data.remaining > 0 && (
          <p className="mt-4 text-center text-xs text-red-500 font-medium">⚠️ 만료일이 7일 이내입니다. 연장을 요청하세요.</p>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-gray-100">
      <span className="text-sm text-gray-500 font-medium">{label}</span>
      <span className="text-sm font-semibold text-gray-800">{value}</span>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--ios-bg)" }}>
      <div className="text-center">
        <div className="w-10 h-10 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-500">불러오는 중...</p>
      </div>
    </div>
  );
}

function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "var(--ios-bg)" }}>
      <div className="ios-card w-full max-w-sm p-6 text-center">
        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} className="text-red-500">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">오류</h2>
        <p className="text-sm text-gray-500">{message}</p>
      </div>
    </div>
  );
}

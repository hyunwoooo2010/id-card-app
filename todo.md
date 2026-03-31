# 주민등록증 모바일 확인서비스 TODO

## DB & 서버
- [x] DB 스키마 설계 (idCards, admins, serverConfig 테이블)
- [x] DB 마이그레이션 실행
- [x] DB 헬퍼 함수 작성 (server/db.ts)
- [x] tRPC 라우터 구현 (idCard, admin 라우터)
- [x] 파일 업로드 API (S3 연동)
- [x] 토큰 기반 권한 관리 (일반/총판/관리자)

## 프론트엔드 페이지
- [x] iOS 스타일 글로벌 테마 및 CSS 설정
- [x] 메인 민증 화면 (/?token=...) - 사진, 이름, 주민번호, 주소, QR코드, 프로그레스바
- [x] 상세정보 모달 (발급일자, 발급지역)
- [x] 만료일 확인 페이지 (/?token=...&check=true)
- [x] 관리자 페이지 (/admin?token=...) - 유저 목록, 총판 관리, 공지사항
- [x] 민증 생성 페이지 (/create?token=...) - 사진 업로드, 정보 입력
- [x] 민증 수정 페이지 (/edit?token=...&user_token=...) - 정보 수정/삭제

## 기능
- [x] 30초 QR코드 자동 갱신 + 프로그레스바
- [x] 캡처 방지 워터마크 마퀴 텍스트
- [x] 권한별 페이지 접근 제어
- [x] iOS 네이티브 앱 스타일 UI (Safe Area, 카드 디자인)

## 테스트
- [x] tRPC 라우터 vitest 테스트 작성 (15개 테스트 통과)

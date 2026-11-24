# SSWEEK — AI 일정관리 + 관리자 웹 통합 프로젝트

사용한 자료:
- `ai-schedule.zip`: React 사용자 화면 + Node/Express 서버, 기존 기능
- `synapse-admin-web-main.zip`: 관리자 웹 디자인 + 관리자 API 계약 문서

**한 개의 Express API 서버(port 4000)**에 사용자 API와 관리자 API를 통합했습니다. 새 관리자 웹은 실제 `fetch` 요청으로 동작하며, 원본 SVG 디자인은 `admin-web/design/`에 보존했습니다.

## 1. 현재 MySQL이 이미 설치되어 있는 경우 (사용자 상황)

기존 `ai_schedule`의 **5개 테이블을 지우거나 다시 만들지 마세요.**
MySQL Workbench에서 `server/sql/02_admin_extension.sql`만 열어 실행하세요. 다음 5개 테이블을 추가합니다.

- `admin_accounts`, `admin_sessions`, `analysis_logs`, `analysis_configs`, `analysis_rules`

기존 `users`는 `name` 컬럼, `events`는 `start_at`/`end_at`/`notes` 컬럼이 있는 것으로 가정합니다. 실제 DB가 다르면 기존 테이블을 임의로 지우지 말고 `DESCRIBE users; DESCRIBE events;`로 확인하세요.

**처음 설치한 새 MySQL**인 경우에만 `01_core_for_new_install.sql` → `02_admin_extension.sql` 순서로 실행합니다. `legacy_uploaded_schema_REFERENCE_ONLY.sql`은 다른 테이블 구조이므로 실행하지 않습니다.

## 2. 서버 실행 (VS Code, Windows PowerShell)

```powershell
cd server
Copy-Item .env.example .env
npm.cmd install
```

`server/.env` 파일에서 **MySQL 서버용 계정 정보**를 입력하세요. `DB_USER=ai_schedule_app`, `DB_NAME=ai_schedule`입니다. `JWT_SECRET`은 아래에서 생성한 임의 문자열을 입력하세요.

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

⚠️ `.env`는 원본 ZIP에서 제외되었고 이 결과물에도 포함하지 않았습니다. **이전 서버의 .env를 통째로 공유하지 말고** 새 로컬 설정을 사용하세요.

```powershell
npm.cmd run dev
```

헬스체크: `http://localhost:4000/api/v1/health`

기존에 발급한 사용자 JWT는 새 발급 정책과 다르기 때문에 **다시 로그인해야 합니다.**

## 3. 관리자 계정 만들기 (최초 1회)

`server/.env`에 다음 항목을 임시로 추가하세요. 두 번째 비밀번호는 MySQL root 비밀번호와 **달라야 합니다.**

```ini
ADMIN_USERNAME=admin
ADMIN_PASSWORD=여기에_본인만_아는_12자_이상_비밀번호
```

```powershell
npm.cmd run create-admin
```

완료 후 `.env`에서 `ADMIN_PASSWORD` 줄을 삭제하세요. 관리자 비밀번호는 DB에 해시로 저장됩니다. 기본 데모 계정/비밀번호는 없습니다.

관리자 웹: `http://localhost:4000/admin-web/`

## 4. 사용자 React 실행

다른 VS Code 터미널에서:
```powershell
cd client
npm.cmd install
npm.cmd run dev
```

사용자 웹: `http://localhost:5173`

## 5. 통합 API

- 사용자: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET/POST /api/v1/events`, `PATCH/DELETE /api/v1/events/:id`, `POST /api/v1/analysis`
- 관리자: `POST /api/v1/admin/auth/login`, `POST /api/v1/admin/auth/logout`, `GET /api/v1/admin/auth/me`, `GET /api/v1/admin/logs`, `GET /api/v1/admin/logs/:id`, `GET /api/v1/admin/analysis/active`, `GET /api/v1/admin/rules`, `GET /api/v1/admin/rules/:id`, `GET /api/v1/admin/analysis/evaluation`
- 기존 경로 `/api/auth`, `/api/schedules`, `/api/analysis`도 당분간 동작

자세한 규칙과 JSON 예시: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

팀원과 공유할 OpenAPI 3.0 명세: [`docs/openapi.yaml`](docs/openapi.yaml). 변경 이유는 [`docs/MERGE_NOTES.md`](docs/MERGE_NOTES.md)에 정리했습니다.

## 6. 검사

서버 폴더에서 `npm.cmd run check-db`로 실제 DB 구조를 확인하고 `npm.cmd test`로 자동 테스트 실행. 이 검사는 날짜·파서 로직과 기본 인증 차단의 자동 테스트에 한정됩니다.
**실제 MySQL 및 사용자 환경에서 회원가입/로그인, 관리자 계정 생성, 로그 조회 등은 아직 별도 통합 검증이 필요합니다.**

## 7. 중요한 제한

- 업로드된 `ai-schedule`의 `server/sql/schema.sql`은 기존 실사용 DB 5개 테이블과 다른 `nickname`/`schedules`/`analyses` 구조였습니다. 따라서 실사용 DB를 기준으로 API와 SQL을 조정했습니다.
- 원본 관리자 SVG는 화면 디자인 목업이고 실제 API 연동이 없었으므로, 읽기 전용 관리자 웹을 새로 구현했습니다.
- 텍스트 분석은 규칙 기반 예시입니다. 이미지 파일만 입력할 경우 오류 메시지를 반환하며 OCR 성공으로 표시하지 않습니다.
- 기존 사용자의 데이터 변경은 피하고, 관리자용 테이블만 추가하도록 설계했습니다. 실데이터 운영 전에 백업을 권장합니다.
- 관리자 UI/DB는 최소 MVP입니다. 배포 시 HTTPS, 중앙집중식 로그인 제한, 보안 점검, 검증 및 운영환경 설정이 추가로 필요합니다.

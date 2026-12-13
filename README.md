# SSWEEK — 관리자 웹 (synapse-admin-web)

분석 로그와 AI 모델·규칙 정보를 조회하는 **읽기 전용 관리자 화면**입니다.
빌드 도구 없이 HTML, CSS, JavaScript와 로고 파일로 동작하며, API는 `synapse-backend`(Express)를 사용합니다.

```
admin-web/          배포 대상 (index.html, script.js, style.css, assets/)
tools/dev_server.py 로컬 확인용 서버 (정적 파일 + /api 프록시)
docs/design/        화면 디자인 목업(SVG) — 배포 대상 아님
```

## 로컬에서 실행

1. `synapse-backend` 서버를 먼저 실행합니다 (`http://127.0.0.1:4000`).
2. 이 폴더에서:

```powershell
python tools/dev_server.py
```

3. 브라우저에서 `http://localhost:5500/admin/` 접속

API 서버 주소가 다르면 환경변수로 지정합니다.

```powershell
$env:ADMIN_API_ORIGIN="http://127.0.0.1:4000"; python tools/dev_server.py
```

관리자 계정은 `synapse-backend`의 `npm.cmd run create-admin`으로 만듭니다. 기본 데모 계정은 없습니다.

## API 연결 방식

`script.js`는 **같은 주소의** `/api/v1/admin/...`을 호출합니다.
로컬에서는 `dev_server.py`가 `/api/*` 요청을 API 서버로 넘겨 줍니다.

## AWS 배포 (S3 + CloudFront)

1. `admin-web/` 안의 파일과 `assets/` 폴더를 경로 구조 그대로 S3 버킷에 업로드합니다 (빌드 과정 없음).
2. CloudFront 배포를 만들고 동작(behavior)을 둘로 나눕니다.
   - 기본(`*`) → S3 오리진
   - `/api/*` → 백엔드 오리진(ALB/EC2 등), 캐시 비활성화, `Authorization` 헤더 전달
3. 화면 전환은 JS 상태로 처리하므로 SPA 새로고침 404 대비(오류 페이지 리다이렉트)는 필요 없습니다.
4. 관리자 토큰을 다루므로 HTTPS로만 제공하세요.

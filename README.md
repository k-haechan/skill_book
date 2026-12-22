# Skill Book: AI 협업용 스킬 모음

AI 코딩 에이전트와 함께 일할 때 반복해서 겪는 문제를 줄이기 위한 **크로스 에이전트 스킬 모음(Antigravity · Claude Code · Codex 호환)**입니다. 지금은 두 묶음이 있습니다.

| 묶음 | 스킬 | 푸는 문제 |
| :--- | :--- | :--- |
| **PR 리뷰 (Ship / Show / Ask)** | `pr-triage`, `pr-review`, `pr-workflow-bootstrap` | 초기 과잉 엄격함, Nitpick 피로도, 대형 Diff, 리뷰 기준 부재 같은 PR 리뷰 병목 |
| **프로토타입** | `prototype` | HTML 화면 시안을 폰 홈 화면에 올려 직접 써 보기까지의 시행착오 |

## 프로토타입: [`prototype`](skills/prototype/SKILL.md)

HTML 화면 시안을 아이폰 홈 화면에 추가해 앱처럼 써 볼 수 있게 감싸고 배포합니다.

- **만들기**: 화면 목록과 원칙을 정하고, 방향이 열려 있으면 여러 안을 한 페이지에서 비교해 고릅니다.
- **감싸기**: `wrap.mjs`가 시안 사본에 홈 화면 웹앱 껍데기를 입힙니다. iOS가 화면 위쪽에 덮는 흐림, 화면마다 다시 그려지는 상단 막대, 고정 크기 시안의 잘림, 예전 화면이 남는 캐시 문제를 처음부터 피합니다.
- **배포 3가지**: Tailscale(나만 보기), GitHub Pages, Cloudflare Pages. 공개되는 두 방식은 `--yes` 없이는 실제로 올리지 않습니다.
- **검증 상태**: Tailscale 경로는 실제 아이폰에서 써 봤습니다. GitHub Pages와 Cloudflare 배포 스크립트는 드라이런만 테스트했고 실제 업로드는 아직 해 보지 않았습니다. Windows에서도 아직 실행해 보지 않았습니다. 위쪽 흐림은 iOS 26.2 시뮬레이터에서 재현되지 않아 실제 폰에서만 확인할 수 있습니다.

```bash
node skills/prototype/scripts/wrap.mjs --src <시안 폴더> --out <출력 폴더> --name "<앱 이름>" --target tailscale
node skills/prototype/scripts/serve.mjs --root <출력 폴더> --tailscale --detach
```

아래부터는 PR 리뷰 묶음의 설명입니다.

---

## 핵심 철학: 되돌리는 비용(Reversibility) 기반 3트랙

모든 PR을 똑같은 엄격함으로 심사하지 않습니다. **틀렸을 때 되돌리는 비용**과 **현재 프로젝트 단계(`explore` / `build` / `harden`)**에 따라 트랙을 기계적으로 분류하고, AI 리뷰어의 검수 강도와 사람의 확인 범위를 잠급니다.

| 트랙 라벨 | 적용 대상 / 단계 | AI 리뷰 강도 | 허용 출력 | 사람(본인)의 확인 범위 |
| :--- | :--- | :--- | :--- | :--- |
| **`review:ship`** | 문서, 테스트, 단순 UI/문구, 초기 프로토타입(`explore`) | 스킵 또는 **P0(동작 불가·치명적 보안·데이터 유실)**만 체크 | `[BLOCK]` (P0만, 최대 3건)<br>`[DEFER]`·`[NIT]` 금지 | CI 통과 및 핵심 시나리오 1회 실행 후 **즉시 머지** |
| **`review:show`** | 일반 기능 구현, 반복 CRUD (`build`) | Draft 자가 검수: **P0~P1**(요구사항 누락, API 계약 파괴, 스키마 충돌, 도메인 규칙 위반) | `[BLOCK]` + `[DEFER]`(최대 3건)<br>`[NIT]` 금지 | `[BLOCK]` 해소 → `ai-reviewed` 부착 → **선 머지·후 개선** |
| **`review:ask`** | DB 마이그레이션, 인증·권한, 결제, 인프라, 핵심 도메인(`harden`) | **사전 10~15분 스펙 체크** + **분리된 독립 세션**으로 엣지 케이스·동시성·보안·복구 가능성(P0~P2) 검증 | `[BLOCK]` + `[DEFER]`<br>`[NIT]` 금지 | 데이터 정합성, 동시성, 실패 시 복구 가능성 **직접 정독 후 승인** |

### 보조 시그널 라벨 (자동/절차 부여)
- **`size:xl`**: lockfile·생성 파일을 제외한 순수 변경량이 **400줄 초과**할 때 자동 부착 → 상세 리뷰 전 Stacked PR 분할(스키마 → 핵심 로직 → 연동) 권고 또는 예외 사유 명시.
- **`ai-reviewed`**: 작성자가 Draft 단계에서 AI 자가 검수를 완료하고 모든 `[BLOCK]`을 해소했을 때 부착 → 중복 리뷰 방지.

---

## 구성 요소

### 1. 크로스 에이전트 스킬 (`skills/`)
- **[`pr-triage`](skills/pr-triage/SKILL.md)**: 현재 Diff와 프로젝트 단계를 `classify-diff.mjs`로 분석해 트랙(`review:ship|show|ask`)과 `size:xl` 여부를 판정하고, `review:ask` 사전 스펙 체크 및 PR 생성을 가이드합니다.
- **[`pr-review`](skills/pr-review/SKILL.md)**: PR 라벨에 따라 AI 리뷰 강도를 자동 분기합니다. **생성 세션과 리뷰 세션 분리**, **`[BLOCK]` / `[DEFER]` 강제 포맷**, **`[NIT]` 출력 원천 금지** 규칙을 집행합니다.
- **[`pr-workflow-bootstrap`](skills/pr-workflow-bootstrap/SKILL.md)**: 새 프로젝트나 기존 GitHub 레포지토리에 라벨, `labeler.yml`, `pr-triage.yml`, PR 템플릿, `AGENTS.md` 규칙을 한 번에 이식합니다.

### 2. GitHub 자동화 & AGENTS 템플릿 (`templates/`)
- `templates/github/labels.json`: 5개 핵심 라벨의 단일 진실 원천(SSOT)
- `templates/github/labeler.yml`: `actions/labeler@v5`용 경로 기반 자동 라벨링 규칙
- `templates/github/workflows/pr-triage.yml`: 경로 라벨링 + 우선순위 해소(`ask > show > ship`) + 400줄 초과 `size:xl` 감지 + 트랙 가이드 Sticky 코멘트 워크플로우
- `templates/github/pull_request_template.md`: 트랙·단계·불변식·Draft 자가 검수 체크리스트 포함 PR 템플릿
- `templates/agents/AGENTS.pr-review.md`: 대상 프로젝트의 `AGENTS.md`에 삽입할 생성 앞단 규칙 및 세션 분리 가이드

### 3. 자동화 스크립트 (`scripts/`)
- `scripts/install-skills.mjs` (`.ps1`): 모든 스킬을 전역(`~/.agents/skills`, `~/.gemini/config/skills`) 또는 대상 프로젝트(`.agents/skills`)에 설치
- `scripts/sync-github-labels.mjs` (`.ps1`): `gh` CLI로 대상 GitHub 리포지토리에 5개 라벨을 멱등하게 생성·업데이트

---

## 빠른 시작 (Quick Start)

### 1) 로컬 에이전트에 스킬 설치
```powershell
# 드라이런으로 설치 경로 먼저 확인
node scripts/install-skills.mjs --target global-agents --dry-run

# 전역 설치 (~/.agents/skills/ — Antigravity, Claude Code, Codex 공용)
node scripts/install-skills.mjs --target global-agents --force

# 또는 특정 프로젝트 워크스페이스에 설치
node scripts/install-skills.mjs --target C:\path\to\my-project --force
```
> **참고 (Windows PowerShell)**: 기본 ExecutionPolicy가 `Restricted`인 환경에서는 `.ps1`과 `npm` 대신 위 `node scripts/...mjs` 및 `node --test` 명령을 직접 사용하세요. ExecutionPolicy가 허용된 환경에서는 `.\scripts\install-skills.ps1 -Target global-agents -DryRun`도 사용할 수 있습니다.

### 2) 대상 GitHub 리포지토리에 라벨 동기화
```powershell
# 드라이런
node scripts/sync-github-labels.mjs --repo owner/repo --dry-run

# 실제 생성/업데이트 (gh auth login 필요)
node scripts/sync-github-labels.mjs --repo owner/repo
```

### 3) 로컬 Diff 즉시 분류 테스트
```powershell
# 현재 브랜치 변경사항 분류 (기본 base: origin/main, stage: build)
node skills/pr-triage/scripts/classify-diff.mjs --base main --stage build

# 스테이징된 변경사항을 Explore 단계 기준으로 JSON 출력
node skills/pr-triage/scripts/classify-diff.mjs --staged --stage explore --json
```

### 4) 전체 검증 테스트 실행
```powershell
node --test tests/*.test.mjs
```

---

## 일상 개발 루프 예시

1. **Explore / MVP 단계**: 대상 레포 `AGENTS.md`에 `PROJECT_STAGE: explore` 선언 → 민감 경로 외 변경은 `review:ship`으로 즉시 통과 → 속도 극대화.
2. **Build / 기능 확장 단계**: `PROJECT_STAGE: build` 전환 → 일반 기능은 Draft PR(`review:show`) 생성 → 독립 세션에서 `pr-review` 실행 → `[BLOCK]`만 수정 후 `ai-reviewed` 부착하고 선 머지.
3. **High-Risk / Harden 단계**: 마이그레이션·인증·결제 변경은 자동으로 `review:ask` 승격 → 코드 작성 전 10~15분 스펙 체크 → 분리된 리뷰 세션 검증 + 사람 정독 승인 후 머지.

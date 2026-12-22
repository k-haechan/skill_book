# AGENTS.md — skill_book Repository Rules

이 저장소는 AI 코딩 에이전트와 협업할 때 쓰는 **스킬 모음**입니다. PR 리뷰 병목을 해소하는 **Ship / Show / Ask 스킬과 GitHub 자동화 키트**가 한 묶음이고, HTML 시안을 폰에서 써 보게 하는 **`prototype` 스킬**이 또 한 묶음입니다.

## Repository Conventions

1. **Zero-Dependency Runtime**:
   - `scripts/` 및 `skills/*/scripts/`의 Node.js 스크립트는 외부 npm 패키지 없이 Node.js 내장 모듈(`node:fs`, `node:path`, `node:child_process`, `node:test`, `node:assert`)만 사용하는 ESM(`.mjs`)으로 작성합니다.
   - Windows PowerShell 5.1과 macOS/Linux 모두에서 동일하게 동작해야 합니다.
   - 스크립트가 이미 설치된 명령줄 도구(`git`, `gh`, `tailscale`, `wrangler`)를 호출하는 것은 허용합니다. 스크립트가 npm 패키지를 import하거나 설치를 전제로 하는 것은 여전히 금지합니다. `npx`로 도구를 내려받아 실행하는 경로는 사용자가 옵션으로 명시했을 때만 씁니다.

2. **Label Single Source of Truth (SSOT)**:
   - 모든 라벨 이름·색상·설명은 `templates/github/labels.json`을 기준으로 유지합니다.
   - 핵심 트랙 3종: `review:ship`, `review:show`, `review:ask`
   - 보조 시그널 2종: `size:xl`, `ai-reviewed`
   - 라벨 우선순위는 항상 `review:ask` > `review:show` > `review:ship`입니다.

3. **Skill Authoring Standard**:
   - 모든 스킬은 `skills/<skill-name>/SKILL.md`에 위치하며 YAML frontmatter(`name`, `description`)가 필수입니다.
   - 본문은 간결하게 유지하고, 상세 루브릭·템플릿은 `references/`에, 결정론적 로직은 `scripts/`에 분리합니다(Progressive Disclosure).
   - `SKILL.md` 내부의 모든 상대 링크는 실제 존재하는 파일을 가리켜야 합니다.

4. **Verification Before Commit**:
   - 변경 후 반드시 `npm test` (`node --test tests/*.test.mjs`)를 실행해 모든 분류 로직과 자산 유효성을 검증합니다.

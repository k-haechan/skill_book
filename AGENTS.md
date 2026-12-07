# AGENTS.md — skill_book Repository Rules

이 저장소는 AI 코딩 에이전트 협업 시 발생하는 PR 리뷰 병목을 해소하기 위한 **Ship / Show / Ask 스킬 북 및 GitHub 자동화 키트**입니다.

## Repository Conventions

1. **Zero-Dependency Runtime**:
   - `scripts/` 및 `skills/*/scripts/`의 Node.js 스크립트는 외부 npm 패키지 없이 Node.js 내장 모듈(`node:fs`, `node:path`, `node:child_process`, `node:test`, `node:assert`)만 사용하는 ESM(`.mjs`)으로 작성합니다.
   - Windows PowerShell 5.1과 macOS/Linux 모두에서 동일하게 동작해야 합니다.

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

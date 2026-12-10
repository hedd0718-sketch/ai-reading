# 필(必)의 서재 — 프로젝트 규칙

## 구성
- `library/books.json`: 초기 64권 목록 (8개 영역 × 8권, id `SYS01`~`HUM08`).
- `library/SUMMARY_GUIDE.md`: 요약본 작성 기준(분량·7개 섹션·형식). 모든 요약 작업은 이 문서를 그대로 따른다.
- `library/summaries/<ID>.md`: 요약본 원본(로컬 사본).
- `library/scripts/validate-summaries.mjs [ID...]`: 요약 검증(글자 수 6,000~7,000, 섹션 순서, 금지 문법).
- `library/scripts/build-seed.mjs`: 요약·책 → `library/site/dev-fixture.json`(로컬 가짜 DB) + `library/seed/plan.json`(아티팩트 DB 업로드 배치, 배치당 50개·1MiB 이하).
- `library/site/index.html`: 서재 아티팩트 본체. `localhost`에서 열면 가짜 DB(localStorage), claude.ai에서 열면 아티팩트 DB를 쓴다.
- 로컬 미리보기: `.claude/launch.json`의 `pil-library` (`node library/scripts/serve.mjs 5178`).

## 게시된 서재
- 아티팩트 URL: https://claude.ai/artifact/B822WgSzAkDoZ41tkSHEEr
- 페이지를 고친 뒤에는 `library/site/index.html`을 이 아티팩트(slug `51f639ae-dd02-46cf-8e94-aafee12f62a7`)에 `publish_files`로 다시 게시한다. 기존 capabilities(db·user·sample·downloads·desktop)는 그대로 유지된다.
- 데스크톱 앱: `desktop` capability로 Claude 데스크톱 앱에서 "앱으로 설치"가 가능하다. 앱 아이콘은 페이지의 `drawAppIcon()`이 그리고, 창 크기는 `APP_WINDOW`로 정한다. 추가 권한은 쓰지 않는다(`claude-artifacts-manifest`의 `permissions: []`). 권한을 늘릴 땐 이 목록과 실제 호출을 함께 바꾼다.
- 요약을 대량으로 바꿨을 때(여러 권): `node library/scripts/build-seed.mjs` → `library/site/library-seed.json`을 index.html과 함께 게시한다. owner가 서재를 열면 "새 요약본이 준비되어 있습니다 [서재에 반영]" 배너가 뜨고, 누르면 `summaries`와 `books.chars`가 갱신된다(`meta/seed.rev`로 반영 여부 기록). 표시 기록·진도는 건드리지 않는다.
- DB 컬렉션: `books/{id}`, `summaries/{id}` (`{md}`), `marks/{id}`, `checklist/{id}`. 쓰기는 owner만 가능(rules: root `write: "owner"`).
- 사용자가 직접 꽂은 책의 id는 `<영역코드>X<base36 시각>` 형식이고 `rank >= 100`, `requested: true`, `hasSummary: false`로 생성된다.

## "서재 요약 요청 처리해줘"
사용자가 이 문장(또는 같은 뜻)을 입력하면 다음을 수행한다.
1. `db_query`(또는 `db_list`)로 위 아티팩트의 `books` 컬렉션에서 `where: [["requested","==",true],["hasSummary","==",false]]`인 책을 찾는다. 없으면 "대기 중인 요청이 없다"고 보고하고 끝낸다.
2. 각 책에 대해 `library/SUMMARY_GUIDE.md` 기준으로 요약본을 작성해 `library/summaries/<id>.md`에 저장한다. 실존 여부·한국어판 제목·저자가 의심스러우면 WebSearch로 확인하고, 확인되지 않으면 요약을 만들지 말고 사용자에게 보고한다. 여러 권이면 영역별로 묶어 서브에이전트로 나눠 작성해도 된다.
3. `node library/scripts/validate-summaries.mjs <id...>`가 모두 통과할 때까지 고친다.
4. 몇 권이면 `db_write`(한 번에 50개 이하)로 각 책마다 `summaries/{id}`를 `set {md}` 하고, `books/{id}`를 `update {hasSummary: true, requested: false, chars: <줄바꿈 제외 글자 수>}` 한다. 기존 문서는 먼저 읽어 얻은 `version`을 `ifVersion`으로 넣는다. 권수가 많아 본문이 1MiB에 가까우면 위의 `library-seed.json` 배너 방식으로 반영한다(이때도 `requested: false`는 `db_write`로 따로 갱신).
5. 처리한 책 제목과 글자 수, 건너뛴 책과 이유를 보고한다.

## 요약 원칙(요약 — 전체는 SUMMARY_GUIDE.md)
- 섹션 7개 고정: 한 줄로 말하면 / 왜 지금 이 책인가 / 핵심 개념 한눈에 / 책의 흐름(절반 비중, ### 소제목) / 내 일에 적용하기 / 비판적으로 읽기 / 함께 읽으면 좋은 책.
- 마크다운은 `##`, `###`, `-`, `>`, `**`만. 표·번호 목록·이모지 금지. 평서체 "~다". 원문 직접 인용·출처 불명 수치 금지.

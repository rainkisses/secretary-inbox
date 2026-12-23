# 靑林밀린업무방 (secretary-inbox) v2.3.1

**靑林컴퍼니 임시저장소** — 똑띠·단디·야무가 올린 **확인 대기 항목**과 그 항목의 **본문·HTML 미리보기·PDF·이미지·참고 링크**, 그리고 거기에 바로 남기는 **항목 전용 코멘트**를 한곳에 모아 두는 종단간 암호화 PWA입니다.

- 배포: `https://rainkisses.github.io/secretary-inbox/`
- 별도 저장소(`rainkisses/secretary-inbox`)로 분리해 다른 앱(`브릿지`·`똑띠`)과 PWA 설치 영역이 겹치지 않습니다. (`manifest`의 `id`·`start_url`·`scope` 모두 `/secretary-inbox/` 절대경로)
- 첫 접속은 전용 링크(`…/#key=<전용 키>`)로 한 번만 열면 키가 이 기기에 저장되고, 이후에는 홈 화면의 **靑林밀린업무방** 아이콘만 눌러도 자동으로 연결됩니다. 키는 주소의 `#` 뒤에만 있어 서버로 전송되지 않으며, 열자마자 주소창에서 지워집니다.
- 보내는 즉시 이 기기에서 **AES-GCM-256**으로 암호화되어 저장됩니다. 서버(Supabase)에는 암호문만 남고, 전용 키 없이는 아무도 풀 수 없습니다.
- **이 저장소에는 실제 업무 내용(항목 제목·본문·첨부·이미지)이 평문으로 들어 있지 않습니다.** 실제 내용은 모두 암호화 저장소에서만 읽습니다.

## 화면

- **밀린 업무** — `전체` / `똑띠`(녹색 `#16A34A`·다크 `#22C55E`) / `단디`(레드 `#E11D48`·다크 `#F43F5E`) / `야무`(블랙&화이트 `#111827`·`#F8FAFC`, 다크에서는 반전) 필터 칩과 건수 배지, 항목 카드. v2.2: 비서별 독립 큐 3개를 합쳐 보여 주고, 카드의 `완료 · 삭제`·`되돌리기`·`+ 항목 추가`는 그 담당 비서의 큐만 갱신합니다.
  - 카드에는 내용에 따라 **`본문 있음` / `HTML 미리보기` / `PDF` / `이미지 N장` / `파일 N` / `코멘트 N`** 배지가 붙습니다.
  - **카드를 탭하면 상세 보기 화면**이 열립니다. 카드 아래 `지시·자료 남기기`는 기존처럼 `지시 채팅`으로 넘어갑니다.
  - `완료 · 삭제`하면 목록에서 바로 빠지고, 암호화 저장소의 큐 상태도 함께 갱신됩니다. 6초 동안 `되돌리기`로 되살릴 수 있습니다.
  - 오른쪽 아래 `+ 항목 추가`.
- **항목 상세 보기**
  - 제목·메모·담당 배지·참고 링크 버튼.
  - 내용 탭: **본문**(마크다운 — 제목·굵게·표·목록·링크 렌더링) / **HTML 미리보기**(`iframe sandbox=""` + `srcdoc`, 스크립트 차단·스타일 보존, 폰 폭 반응형) / **PDF**(복호화 Blob URL → 열기·다운로드) / **이미지 N장**(복호화 썸네일 → 전체화면 라이트박스) / **파일**(다운로드).
  - **항목 전용 코멘트 스레드**: 이 항목(`item_id`)에 달린 코멘트·첨부를 시간순으로. 말풍선마다 상태(`대기 중` → `✓ 수거됨`)·복사·삭제. 아래 입력창에서 텍스트 + 사진/파일(최대 50MB)을 바로 보내면 기존 `지시 채팅`과 같은 암호화 스트림(`to`, `itemId`, `itemTitle`)으로 저장됩니다.
  - 상단 `완료 · 삭제`(6초 되돌리기).
- **지시 채팅** — 받는 비서 pill(`똑띠` / `단디` / `야무`)과 연결된 항목 칩, 사진·파일 첨부(최대 50MB), 보내는 즉시 저장. 전체 코멘트 통합 보기 + 새 일반 지시 작성. 말풍선마다 받는 비서 배지·연결 항목 태그·시각·상태(`대기 중` → `✓ 수거됨`), 복사·삭제. 설정 시트에 `전체 복사`·테마·Enter 키 설정.
- 단디·야무 항목은 암호화 저장소로 동기화되고, 단디·야무에게 지시를 남기면 똑띠가 `blueforest.note@gmail.com` 메일로 전달합니다.

## 데이터

기존 개인 메신저(`브릿지`)가 쓰는 Supabase의 `bridge_messages` 테이블과 `bridge-files` 버킷을 그대로 쓰되, 전용 채널로 완전히 분리되어 있습니다. 전용 키는 이 저장소에 들어 있지 않습니다.

| 방 | `room_hash` | 쓰는 것 |
| --- | --- | --- |
| 기존 방 | `SHA-256("secretary-inbox-v1:" + secret)` | 지시·코멘트 말풍선(`text`/`image`/`file`), 수거 `ack` — v1.0과 같은 방(유지) |
| 똑띠 큐 방 | `SHA-256("secretary-inbox-v1:" + secret + ":queue:ttoktti")` | 똑띠 확인 대기 큐(`kind='queue'`) |
| 단디 큐 방 | `SHA-256("secretary-inbox-v1:" + secret + ":queue:dandi")` | 단디 확인 대기 큐(`kind='queue'`) |
| 야무 큐 방 | `SHA-256("secretary-inbox-v1:" + secret + ":queue:yamu")` | 야무 확인 대기 큐(`kind='queue'`) |

**v2.2: 비서별 독립 큐 3개** — 한 비서가 자기 큐를 올리거나 고칠 때 그 비서의 큐 방 행만 새 `rev`로 올리고 이전 행을 지웁니다. 다른 비서의 큐 방은 건드리지 않으므로 동시에 올려도 서로 덮어쓰지 않습니다. 주인님 브라우저는 같은 `#key=` 키로 네 방을 모두 복호화해 한 화면(`전체 / 똑띠 / 단디 / 야무`)에 합쳐 보여 줍니다(정렬: `addedAt` 내림차순, 같으면 똑띠→단디→야무·큐 안 순서). `완료 · 삭제`·`+ 항목 추가`·`되돌리기`는 그 항목 담당 비서의 큐만 갱신하고, 코멘트는 기존 방의 말풍선으로 저장되어 큐를 건드리지 않습니다. v2.1의 단일 큐(기존 방의 `kind='queue'`)는 v2.2 앱이 마이그레이션 전 과도기에 비서별로 나눠 읽을 수 있게 호환합니다.

| `bridge_messages.kind` | payload(암호문) | 뜻 |
| --- | --- | --- |
| `text` / `image` / `file` | `{v:1, cid, type, text, ts, to, itemId?, itemTitle?, name?, mime?, size?}` | 지시·코멘트 말풍선 (`to` = 똑띠·단디·야무) |
| `ack` | `{v:1, type:'collected', upto, by, ts}` | `upto` 이전 지시까지 수거됨 표시 |
| `queue` | `{v:2, type:'queue', rev, updatedAt, by, owner, items:[…]}` | 그 비서의 확인 대기 큐 상태 — 그 큐 방에서 `rev`가 가장 높은 행이 최신 (`owner` = `ttoktti`/`dandi`/`yamu`) |

큐 항목(v2.0+):

```json
{
  "id": "it-…", "owner": "똑띠|단디|야무", "title": "…", "memo": "…",
  "link": "https://…", "linkLabel": "…", "addedAt": 0,
  "body_md": "본문 마크다운",
  "links": [{ "url": "https://…", "label": "이름" }],
  "attachments": [{
    "id": "att-…", "name": "파일명.html", "mime": "text/html", "size": 12345,
    "storage_path": "<큐 방 room_hash>/att-….enc", "iv": "<base64 12바이트>",
    "preview_type": "html|pdf|image|file"
  }]
}
```

- 첨부 파일은 `bridge-files/<큐 방 room_hash>/att-….enc` 에 `iv(12바이트) ‖ AES-GCM 암호문` 으로 올라가고, 큐 JSON에는 위치·IV·크기만 둡니다. 앱은 그 자리에서 복호화해 미리보기·다운로드에 씁니다. (v2.1에서 올린 기존 첨부는 기존 방 폴더 경로를 그대로 가리킵니다 — 앱·수거 스크립트 모두 기존 방 폴더와 큐 방 폴더를 함께 허용합니다.)
- `body_md`는 200,000자, 첨부는 항목당 20개·`preview_type`은 `html`/`pdf`/`image`/`file`로 제한됩니다.
- **한 큐는 한 비서 전용** — `collect.py push-queue --owner ttoktti|dandi|yamu`(기본 `ttoktti`)는 다른 비서의 `owner`가 적힌 항목을 거부합니다. `queue --owner …`로 한 큐, `queue --all`로 세 큐를 병합해 읽습니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 화면(목록·지시 채팅·상세 보기·시트) |
| `style.css` | 테마·스타일 (한글 `word-break: keep-all`, 상세·마크다운·갤러리·스레드) |
| `app.js` | 암호화·저장·큐 동기화·상세 보기·마크다운 렌더·스레드·UI 로직 |
| `manifest.webmanifest` | PWA 매니페스트 (`靑林밀린업무방`, `/secretary-inbox/` 절대경로) |
| `sw.js` | 서비스 워커 (`secretary-inbox-v2.3.1`, network-first `no-store` + 타임아웃(HTML 3.5초·자산 4초) → 실패·지연·비정상 응답이면 캐시 폴백, `secretary-inbox-*` 캐시만 정리) |
| `icons/` | 앱 아이콘 (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`) — v2.1: 딥 포레스트~청록 배경·문서함 트레이·`靑林` 한자·똑띠(녹색)·단디(레드)·야무(블랙&화이트) 3색 점 (`work/secretary-inbox-tools/make_icons.py`) |

수거·큐 동기화 스크립트(`collect.py`, v2.2)와 비밀 설정은 워크스페이스에만 두고 저장소에 올리지 않습니다(`.gitignore`). `collect.py push-queue --owner ttoktti|dandi|yamu`는 그 비서의 큐 방에만 `body_md`·`links`·`attachments`(로컬 파일을 AES-GCM-256으로 암호화해 `bridge-files`의 그 비서 큐 폴더에 업로드)를 실어 새 `rev` 행을 올리고, 그 비서 큐 방의 이전 큐 행만 정리합니다. 큐에서 빠진 항목의 첨부는 어느 방의 어떤 행도 더 이상 참조하지 않을 때만 정리합니다. 단디·야무가 직접 쓸 수 있는 최소 독립 업로드 가이드는 워크스페이스 `work/secretary-inbox-v22/agent-upload-guide.md`에 있습니다(저장소에 올리지 않음).

## v2.3.1 — 미전송 초안 자동 저장

- **입력 즉시 localStorage 저장** — 항목 상세 코멘트 입력창(`#dInput`, 항목 id별 키 `secretary_inbox_draft_item_v1:<itemId>`)과 지시 채팅 입력창(`#input`, 전역 키 `secretary_inbox_draft_chat_v1`)에 타이핑하는 텍스트를 `input` 이벤트마다 debounce 없이 바로 저장합니다. `visibilitychange`(백그라운드 전환)·`pagehide`·`beforeunload`에서도 현재 입력값을 한 번 더 저장합니다. `sessionStorage`가 아니라 **`localStorage`** 를 써서 탭이 메모리에서 해제돼도 살아남습니다.
- **복원** — 새로고침·새 탭·앱 재실행 뒤 지시 채팅을 열면 전역 초안이, 항목 상세를 열면 그 항목의 초안이 입력창에 그대로 돌아오고, textarea 높이도 내용에 맞게 다시 조절됩니다(`autosize`·`detailAutosize`).
- **전송 성공 시에만 삭제** — 보내기 버튼을 눌러도 초안은 바로 지우지 않습니다. 말풍선이 `status: 'saved'`가 되는 `flushMessage` 성공 시점에(`draftSettleSent`) 보낸 원문(`draftRaw`)과 저장된 초안이 같을 때만 지웁니다. 오프라인·실패로 대기 중인 말풍선이 있으면 초안을 유지하되, 같은 글이 이미 대기 말풍선으로 있으면 입력창에 중복으로 다시 채우지 않습니다. 입력창을 직접 비우면 초안도 지워집니다.
- 버전 표기·SW 캐시(`secretary-inbox-v2.3.1`)·자산 쿼리(`?v=2.3.1`)를 일괄 갱신했고, v2.3의 스크롤·백그라운드 수정, `word-break: keep-all`, `靑林` 표기, `room_hash` 3개는 그대로입니다.

## v2.3 — 흰 화면·스크롤 튐 수정

- **20초 폴링은 실제로 바뀐 것만 다시 그립니다.** 지시 말풍선·코멘트 해시(`computeMsgsSig`), 비서별 큐 항목 해시(`computeItemsSig`), 코멘트 수(`computeCommentsSig`)가 이전과 다를 때만 지시 채팅·목록 카드를 갱신합니다. 변동이 없으면 열려 있는 상세 화면·목록을 건드리지 않습니다.
- **상세 화면·HTML 미리보기는 재생성하지 않습니다.** 열린 항목의 서명(`detailItemSig`)이 그대로면 `fillDetail` 자체를 건너뛰고, 같은 탭을 다시 그리거나 이미 불러온 HTML 첨부를 다시 세팅하지 않습니다(`S.htmlLoadedKey`·`srcdoc` 유지). 탭을 본문↔미리보기로 오가도 같은 iframe을 그대로 씁니다. 코멘트가 추가·수정되면 코멘트 목록 영역만 새 말풍선을 이어 붙이거나 상태 표시만 바꿉니다(`renderDetailThread` 증분 갱신).
- **상세 스크롤·보던 탭 위치 복원** — 상세를 닫을 때 `sessionStorage`(`secretary_inbox_detail_pos_v1`)에 항목별 스크롤 위치와 탭을 저장해, 같은 항목을 다시 열면 그 위치로 돌아갑니다. 목록 스크롤 위치도 `renderQueue`에서 보존합니다.
- **흰 화면 원천 차단** — 서비스 워커 `secretary-inbox-v2.3`은 앱 셸을 network-first로 받되 HTML 3.5초·자산 4초 타임아웃을 두고, 실패·타임아웃·4xx/5xx면 캐시로 폴백합니다(폴백 응답 헤더 `X-Sec-Inbox-SW: cache`). HTML을 캐시로 폴백한 직후 20초 동안은 자산도 캐시로 즉시 응답합니다. `controllerchange` 자동 `location.reload()`는 보이는 목록 화면이고 상세·입력·첨부·모달·대기 메시지가 없을 때만 실행하고, 그 외에는 배너(`새 버전이 있어요 · 새로고침`)로만 알립니다.
- **백그라운드 복귀** — `document.hidden`이면 폴링 타이머를 멈추고, `visibilitychange`·`pageshow(persisted)` 복귀 시 화면이 비었거나 깨진 상태면 되살린 뒤 조용히 1회 갱신합니다.
- **안전 가드** — 초기화 예외·스크립트 실패 등으로 아무 화면도 표시되지 않으면(흰 화면) 9초 뒤 복구 안내(`다시 불러오기` 버튼)를 띄웁니다.

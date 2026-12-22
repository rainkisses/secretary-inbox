# 비서단 확인함 (secretary-inbox)

똑띠·단디·야무가 올린 **확인 대기 항목**과 내가 남긴 **지시·자료**를 한곳에 모아 두는 개인 확인함 PWA입니다.

- 배포: `https://rainkisses.github.io/secretary-inbox/`
- 별도 저장소(`rainkisses/secretary-inbox`)로 분리해 `브릿지`·`똑띠`와 PWA 설치 영역이 겹치지 않습니다. (`manifest`의 `id`·`start_url`·`scope` 모두 `/secretary-inbox/` 절대경로)
- 첫 접속은 전용 링크(`…/#key=<전용 키>`)로 한 번만 열면 키가 이 기기에 저장되고, 이후에는 홈 화면의 **비서단 확인함** 아이콘만 눌러도 자동으로 연결됩니다. 키는 주소의 `#` 뒤에만 있어 서버로 전송되지 않으며, 열자마자 주소창에서 지워집니다.
- 보내는 즉시 이 기기에서 **AES-GCM-256**으로 암호화되어 저장됩니다. 서버(Supabase)에는 암호문만 남고, 전용 키 없이는 아무도 풀 수 없습니다.

## 화면

- **확인 대기** — `전체` / `똑띠`(초록 `#22a559`) / `단디`(파랑 `#2563eb`) / `야무`(앰버 `#d97706`) 필터 칩과 건수 배지, 항목 카드(담당 배지 · 제목 · 메모 · 링크 · `지시·자료 남기기` · `완료 · 삭제`), 오른쪽 아래 `+ 항목 추가`.
  - `완료 · 삭제`하면 목록에서 바로 빠지고, 암호화 저장소의 큐 상태도 함께 갱신됩니다. 6초 동안 `되돌리기`로 되살릴 수 있습니다.
  - `지시·자료 남기기`는 `지시 채팅`으로 넘어가며 담당 비서와 그 항목을 미리 붙여 줍니다.
  - 서버·기기에 큐 상태가 하나도 없을 때만 초기 확인 대기 11건이 씨앗으로 깔립니다.
- **지시 채팅** — 받는 비서 pill(`똑띠` / `단디` / `야무`)과 연결된 항목 칩, 사진·파일 첨부(최대 50MB), 보내는 즉시 저장. 말풍선마다 받는 비서 배지·연결 항목 태그·시각·상태(`대기 중` → `✓ 수거됨`), 복사·삭제. 설정 시트에 `전체 복사`·테마·Enter 키 설정.
- 단디·야무 항목은 암호화 저장소로 동기화되고, 단디·야무에게 지시를 남기면 똑띠가 `blueforest.note@gmail.com` 메일로 전달합니다.

## 데이터

기존 개인 메신저(`브릿지`)가 쓰는 Supabase의 `bridge_messages` 테이블과 `bridge-files` 버킷을 그대로 쓰되, 전용 채널(`room_hash = SHA-256("secretary-inbox-v1:" + secret)`)로 완전히 분리되어 있습니다. 전용 키는 이 저장소에 들어 있지 않습니다.

| `bridge_messages.kind` | payload(암호문) | 뜻 |
| --- | --- | --- |
| `text` / `image` / `file` | `{v:1, cid, type, text, ts, to, itemId?, itemTitle?, name?, mime?, size?}` | 지시 말풍선 (`to` = 똑띠·단디·야무) |
| `ack` | `{v:1, type:'collected', upto, by, ts}` | `upto` 이전 지시까지 수거됨 표시 |
| `queue` | `{v:1, type:'queue', rev, updatedAt, by, items:[…]}` | 확인 대기 큐 상태 — `rev`가 가장 높은 행이 최신 |

큐 항목: `{"id", "owner": "똑띠|단디|야무", "title", "memo", "link", "linkLabel", "addedAt"}`

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 화면 |
| `style.css` | 테마·스타일 (한글 `word-break: keep-all`) |
| `app.js` | 암호화·저장·큐 동기화·UI 로직 |
| `manifest.webmanifest` | PWA 매니페스트 (`/secretary-inbox/` 절대경로) |
| `sw.js` | 서비스 워커 (`secretary-inbox-v1.0`, network-first, `secretary-inbox-*` 캐시만 정리) |
| `icons/` | 앱 아이콘 (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`) |

수거·큐 동기화 스크립트(`collect.py`)와 비밀 설정은 워크스페이스에만 두고 저장소에 올리지 않습니다(`.gitignore`).

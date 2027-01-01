/* 靑林밀린업무방 v2.5.2 — 靑林컴퍼니 임시저장소.
 * 똑띠·단디·야무가 올린 확인 대기 항목(본문·HTML 미리보기·PDF·이미지·참고 링크)과
 * 항목 전용 코멘트·지시를 한곳에 모아 두는 종단간 암호화 확인함.
 * - 클라이언트에서 AES-GCM-256으로 암호화해 Supabase(bridge_messages / bridge-files)에 저장
 * - 지시 말풍선(kind text/image/file) · 수거 ack(kind ack) 는 이 앱 전용 채널
 *   (room_hash = SHA-256("secretary-inbox-v1:" + secret)) 안에서만 오감
 * - v2.2: 확인 대기 큐 상태(kind queue)는 비서별 독립 방 3개로 분리
 *   (room_hash = SHA-256("secretary-inbox-v1:" + secret + ":queue:ttoktti|dandi|yamu"))
 *   → 한 비서가 자기 큐를 올리거나 고칠 때 다른 비서의 큐 행은 건드리지 않는다.
 *   → 화면에서는 3개 큐를 합쳐 한 목록(전체/똑띠/단디/야무)으로 보여 준다.
 * - v2.3: 20초 폴링은 실제로 바뀐 것(해시 시그니처)만 다시 그린다.
 *   → 열린 상세 화면·HTML 미리보기 iframe(srcdoc)·스크롤 위치를 재렌더로 건드리지 않는다.
 *   → 상세 코멘트는 새 코멘트만 아래에 이어 붙이고, 상세 스크롤·탭 위치는 다시 열 때 복원한다.
 * - v2.3.1: 미전송 초안 실시간 자동 저장(localStorage)
 *   → 상세 코멘트(항목 id별)와 지시 채팅(전역) 입력을 input 이벤트마다 즉시 저장(debounce 없음).
 *   → 새로고침·새 탭·앱 재실행·Android Chrome 탭 메모리 해제 뒤에도 다시 열면 초안이 그대로 복원되고,
 *     textarea 높이도 내용에 맞춰 다시 조절한다.
 *   → 초안은 서버 전송이 실제로 성공(flushMessage 저장 완료)했을 때만 지운다.
 * - v2.3.4: 야무 상징색을 블랙&화이트에서 파랑(#2563EB · 다크 #3B82F6)으로 교체 (style.css)
 * - v2.3.5: 야무 점 아이콘(.cd-y·.rd-y·--y-dot)의 그라데이션 고리 링을 없애고 똑띠·단디와 같은 꽉 찬 단색 원으로 통일 (style.css)
 * - v2.4.0: 항목 담당 변경(똑띠 ↔ 단디 ↔ 야무) — 카드·상세의 3분할 스위치로 담당 비서를 바꾸면
 *   항목을 원래 큐에서 빼서 대상 비서의 큐 맨 앞으로 옮겨 두 큐를 새 rev로 올린다(필드·첨부 메타 유지).
 *   "담당 변경: 단디 → 똑띠" 암호화 코멘트를 항목 스레드에 남겨 collect.py 가 수거하고, 토스트에 6초 되돌리기.
 * - v2.5.0: 카드의 `지시·자료 남기기` 버튼이 지시 채팅 탭으로 넘어가지 않고, 그 카드 바로 아래에
 *   인라인 입력창(텍스트·사진/파일·보내기·상태 피드백)을 펼친다. 보내는 페이로드(itemId·itemTitle·to·kind·text)와
 *   collect.py 호환은 상세 코멘트와 100% 동일하다. 입력 중 폴링 재렌더에도 포커스·초안을 유지한다.
 * - v2.5.1: 안드로이드·브라우저 뒤로가기(popstate) 지원 — 상세·인라인 지시·이미지 크게 보기·모달을
 *   한 겹 열 때마다 history.pushState 로 쌓고, 뒤로가기와 화면의 닫기 버튼(← 목록·닫기·배경·Esc)이
 *   모두 같은 겹 스택(S.navStack)으로 닫힌다. 바닥(목록·채팅)에서만 기본 뒤로가기(앱 종료)에 맡긴다.
 * - v2.5.2: ① 뒤로가기 자가치유 — history 칸마다 seq 를 스택 길이로 확정(replaceState)하고, popstate 때
 *   깊이가 어긋나면 화면에 열린 겹을 반드시 한 겹 닫는다. 새로고침으로 같은 앱 칸이 겹쳐 뒤로가기가
 *   먹지 않던 문제는 한 번 더 history.back() 으로 건너뛴다. UI 닫기(←·닫기·Esc)는 즉시 닫고 기록만 정리.
 *   ② HTML 미리보기 탭 유지 — 큐 재업로드로 첨부 id 가 바뀌어도 보던 미리보기(같은 이름·형식)를 이어 보고,
 *   미리보기 내용이 같으면 iframe srcdoc 을 다시 넣지 않는다(폴링에 본문 탭으로 튕기지 않음).
 *   ③ 항목 확인 상태(state: unread|recheck|hold) 배지 + 목록 상태 필터 칩(전체|미확인|재확인|보류).
 *   ④ 담당 복수 지정(owners 배열) — 똑띠·단디·야무 토글 칩(최소 1명), 공동 담당 카드는 주 소유자 큐에
 *   두고 owner 를 바꾸면 그 비서 큐로 옮긴다. 지시·코멘트는 to(주 담당) + tos(전체 담당)로 보낸다.
 * - 전용 키(secret, base64url 32바이트)는 최초 접속 URL의 #key= 프래그먼트로만 받아 localStorage에 저장
 * - 이 파일에는 secret을 절대 넣지 않는다.
 */
(function () {
  'use strict';

  /* ================= 설정 ================= */
  const CFG = {
    url: 'https://acekvofdqoiahfjkzpod.supabase.co',
    anonKey: 'sb_publishable_-jKVjkM4VVPFne9ag7cY7A_B3AbpA-L',
    bucket: 'bridge-files',
    table: 'bridge_messages',
    roomPrefix: 'secretary-inbox-v1:',
    maxFile: 52428800,             // 첨부 1개 최대 50MB
    bodyMax: 400000,               // 항목 본문(body_md) 최대 글자 수
    limit: 500,                    // 한 번에 불러오는 행 수
    pollMs: 20000,                 // 새 상태·수거 배지(ack) 확인 주기
    retryMs: 12000,                // 오프라인 대기 재전송 주기
    keyLS: 'secretary_inbox_key_v1',
    dataLS: 'secretary_inbox_v1',
    queueLS: 'secretary_inbox_queue_v1',    // v2.1 이전 단일 큐 (v2.2에서는 읽지 않음)
    queuesLS: 'secretary_inbox_queues_v2',  // v2.2 비서별 독립 큐 상태
    themeLS: 'secretary_inbox_theme_v1',
    enterLS: 'secretary_inbox_enter_v1',
    installLS: 'secretary_inbox_install_v1',
    tabLS: 'secretary_inbox_tab_v1',
    toLS: 'secretary_inbox_to_v1',
    detailPosSS: 'secretary_inbox_detail_pos_v1',   // v2.3: 항목별 상세 스크롤·탭 위치 (sessionStorage)
    draftChatLS: 'secretary_inbox_draft_chat_v1',   // v2.3.1: 지시 채팅 미전송 초안 (localStorage)
    draftItemLS: 'secretary_inbox_draft_item_v1:',  // v2.3.1: 항목 코멘트 미전송 초안 — 키 뒤에 itemId (localStorage)
    draftInlineLS: 'secretary_inbox_draft_inline_v1:',  // v2.5.0: 카드 인라인 지시 미전송 초안 — 키 뒤에 itemId (localStorage)
    idbName: 'secretary-inbox-v1',
    idbStore: 'outbox'
  };

  const OWNERS = ['똑띠', '단디', '야무'];
  const OWNER_CLS = { '똑띠': 'ttokti', '단디': 'dandi', '야무': 'yamu' };
  const CD_CLS = { '똑띠': 'cd-t', '단디': 'cd-d', '야무': 'cd-y' };
  const QUEUE_KEYS = { '똑띠': 'ttoktti', '단디': 'dandi', '야무': 'yamu' };
  const QUEUE_SUFFIX = ':queue:';
  const OWNER_ALIAS = {
    '똑띠': '똑띠', 'ttokti': '똑띠', 'ttok': '똑띠', 'tokti': '똑띠',
    '단디': '단디', 'dandi': '단디', 'dd': '단디',
    '야무': '야무', 'yamu': '야무'
  };
  const ICON_SVG_HEAD =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 6.5l2.2 2.2L10 5"/><path d="M4 15.5l2.2 2.2L10 14"/><path d="M13 7h7"/><path d="M13 16h7"/></svg>';

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const $ = function (id) { return document.getElementById(id); };
  const WD = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

  const S = {
    secret: '',
    roomHash: '',
    cryptoKey: null,
    messages: [],
    acks: [],
    items: [],
    filter: 'all',
    stateFilter: 'all',        // v2.5.2: 확인 상태 필터 'all' | 'unread' | 'recheck' | 'hold' (기본 전체)
    tab: 'queue',
    to: '똑띠',
    itemCtx: null,
    addOwner: '똑띠',
    queues: null,           // 비서별 독립 큐 상태 { '똑띠': {...}, '단디': {...}, '야무': {...} }
    undoState: null,
    undo: null,
    pendingFiles: [],          // { tmpId, file, url }
    busy: new Set(),
    blobUrls: new Map(),       // key → objectURL
    memBlobs: new Map(),       // IndexedDB 불가 시 대체
    online: (typeof navigator.onLine === 'boolean') ? navigator.onLine : true,
    dbError: false,
    loaded: false,
    installEvent: null,
    installMode: null,
    installDismissed: false,
    confirmTarget: null,
    lightbox: null,
    detailId: null,            // 열린 상세 보기 항목 id
    detailTab: null,           // 현재 탭 키: 'body' | 'att:<id>' | 'images' | 'files'
    detailAtt: null,           // html/pdf 미리보기 중인 첨부 메타
    detailTabsList: [],        // 이 항목에서 고를 수 있는 탭 목록
    detailPending: [],         // 상세 코멘트에 붙인 파일 { tmpId, file, url }
    attCache: new Map(),       // storage_path → { url, blob, bytes, mime, text }
    theme: 'auto',
    enter: 'newline',
    imgQueue: [],
    imgBusy: false,
    toastTimer: null,
    toastAction: null,
    undoTimer: null,
    pollTimer: null,
    retryTimer: null,
    pullBusy: false,
    booting: false,
    eventsBound: false,
    // v2.3: 폴링에서 실제 변동 여부를 비교하는 시그니처
    sigMsgs: '',
    sigItems: '',
    sigCmt: '',
    // v2.3: 상세 화면 상태(재렌더 방지·위치 보존)
    detailSig: '',
    detailTabsKey: '',
    threadSig: '',
    threadRendered: '',
    htmlLoadedKey: '',
    preferDetailTab: null,
    detailScrollY: 0,
    detailRestore: null,
    // v2.5.0: 카드 바로 아래 펼쳐지는 인라인 지시 입력창 상태
    inlineId: null,            // 인라인 입력창이 열린 항목 id (한 번에 하나)
    inlinePending: [],         // 인라인 입력창에 붙인 파일 { tmpId, file, url }
    inlineLast: {},            // 항목 id → 인라인에서 마지막으로 보낸 말풍선 localId (피드백 표시용)
    // v2.5.1: 뒤로가기 지원 — 화면 겹침 스택(history 깊이와 1:1)
    // 토큰: 'detail' | 'inline' | 'lightbox' | 'modal:<요소 id>'
    navStack: [],
    navSelfGo: 0,              // v2.5.2: 앱이 직접 부른 history.go/back 의 popstate 를 구분하는 카운터
    navBounce: 0               // v2.5.2: 겹친 같은 앱 칸을 건너뛰는 연속 history.back 횟수(최대 4)
  };

  /* ================= 유틸 ================= */
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(ts) { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function ymd(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function full(ts) { return ymd(ts) + ' ' + fmtTime(ts); }
  function dayLabel(ts) { const d = new Date(ts); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()]; }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + 'KB';
    return (n / (1024 * 1024)).toFixed(1) + 'MB';
  }
  function cleanText(raw) {
    return String(raw == null ? '' : raw)
      .replace(/\r\n?/g, '\n')
      .replace(/^[ \t\n]+/, '')
      .replace(/[ \t]+$/gm, '')
      .replace(/\s+$/, '');
  }
  function msgTime(m) { return m.createdAt ? Date.parse(m.createdAt) : m.ts; }
  function truncate(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function strHash(s) {
    s = String(s == null ? '' : s);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36) + '.' + s.length;
  }

  function normOwner(v) {
    const raw = String(v == null ? '' : v).trim();
    if (OWNERS.indexOf(raw) >= 0) return raw;
    const key = raw.toLowerCase();
    return OWNER_ALIAS[key] || OWNER_ALIAS[raw] || '똑띠';
  }

  /* ================= v2.5.2: 확인 상태(state) · 복수 담당(owners) ================= */
  // 항목의 확인 상태: state (없으면 reviewState 도 읽는다) — unread | recheck | hold. 없으면 제목·코멘트로 추론.
  const RSTATES = ['unread', 'recheck', 'hold'];
  const RSTATE_META = {
    unread:  { label: '미확인', cls: 'rs-unread', icon: '🆕' },
    recheck: { label: '지시 반영 · 재확인', cls: 'rs-recheck', icon: '🔄' },
    hold:    { label: '보류', cls: 'rs-hold', icon: '⏸' }
  };
  function normReviewState(v) {
    const s = String(v == null ? '' : v).trim().toLowerCase().replace(/[\s_\-]+/g, '');
    if (!s) return '';
    if (s === 'unread' || s === 'new' || s === 'todo' || s === '미확인' || s === '대기') return 'unread';
    if (s === 'recheck' || s === 'review' || s === 'done' || s === '재확인' || s === '지시반영' || s === '반영') return 'recheck';
    if (s === 'hold' || s === 'paused' || s === '보류') return 'hold';
    return '';
  }
  // 명시 state 가 있으면 그것을, 없으면 [보류] 제목 → hold, 코멘트 있음 → recheck, 그 외 unread
  function reviewStateOf(it) {
    if (!it) return 'unread';
    if (it.state && RSTATE_META[it.state]) return it.state;
    if (/^\s*\[보류\]/.test(it.title || '')) return 'hold';
    if (typeof commentsOf === 'function' && commentsOf(it.id).length > 0) return 'recheck';
    return 'unread';
  }
  function makeStateBadge(it, extraCls) {
    const st = reviewStateOf(it);
    const meta = RSTATE_META[st] || RSTATE_META.unread;
    const el = document.createElement('span');
    el.className = (extraCls || 'sbadge') + ' ' + meta.cls;
    el.dataset.state = st;
    const ic = document.createElement('span'); ic.className = 'sb-ico'; ic.setAttribute('aria-hidden', 'true'); ic.textContent = meta.icon;
    const tx = document.createElement('span'); tx.className = 'sb-tx'; tx.textContent = meta.label;
    el.appendChild(ic); el.appendChild(tx);
    return el;
  }
  function setDetailStateBadge(it) {
    const el = $('detailState');
    if (!el) return;
    const fresh = makeStateBadge(it, 'sbadge');
    el.className = fresh.className;
    el.dataset.state = fresh.dataset.state;
    el.textContent = '';
    while (fresh.firstChild) el.appendChild(fresh.firstChild);
  }
  // owners 배열 + 주 담당(owner) 정규화 — 주 담당은 항상 포함, 똑띠→단디→야무 순서로 중복 제거
  function cleanOwners(rawOwners, primary) {
    const p = queueOwnerOf(primary);
    let src = [];
    if (Array.isArray(rawOwners)) src = rawOwners;
    else if (typeof rawOwners === 'string') src = rawOwners.split(/[,\u00b7\/]/);
    const have = {};
    src.forEach(function (x) {
      const s = String(x == null ? '' : x).trim();
      if (!s) return;
      const o = OWNERS.indexOf(s) >= 0 ? s : (OWNER_ALIAS[s.toLowerCase()] || OWNER_ALIAS[s] || '');
      if (o) have[o] = true;
    });
    have[p] = true;
    return OWNERS.filter(function (o) { return have[o]; });
  }
  function ownersOf(it) {
    if (!it) return [];
    return cleanOwners(it.owners, it.owner);
  }
  function ownersLabel(owners) { return (owners && owners.length ? owners : ['똑띠']).join(' · '); }
  function ownerMatches(it, filter) {
    if (!filter || filter === 'all') return true;
    return ownersOf(it).indexOf(filter) >= 0;
  }
  // v2.5.2: 지시·코멘트의 받는 곳 — to(주 담당) + tos(복수 담당 전체, 2명 이상일 때만)
  function normTos(v) {
    if (typeof v === 'string') v = v.split(/[,\u00b7\/]/);
    if (!Array.isArray(v)) return [];
    const out = [];
    v.forEach(function (x) {
      const s = String(x == null ? '' : x).trim();
      if (!s) return;
      const o = OWNERS.indexOf(s) >= 0 ? s : (OWNER_ALIAS[s.toLowerCase()] || OWNER_ALIAS[s] || '');
      if (o && out.indexOf(o) < 0) out.push(o);
    });
    return out.length > 1 ? out : [];
  }
  function recipientOf(it) {
    const to = queueOwnerOf(it && it.owner);
    const tos = ownersOf(it);
    return { to: to, tos: tos.length > 1 ? tos : [] };
  }

  function hideToast() {
    const el = $('toast');
    if (el) el.hidden = true;
    S.toastAction = null;
  }
  function toast(text, ms, actionLabel, actionFn) {
    const el = $('toast');
    $('toastText').textContent = text;
    const btn = $('toastAct');
    if (actionLabel && actionFn) {
      btn.textContent = actionLabel;
      btn.hidden = false;
      S.toastAction = actionFn;
    } else {
      btn.hidden = true;
      S.toastAction = null;
    }
    el.hidden = false;
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () { el.hidden = true; S.toastAction = null; }, ms || 2200);
  }

  /* ================= v2.5.1/v2.5.2: 뒤로가기(history) 상태 머신 =================
   * 화면 겹침(상세 → 이미지 크게 보기/모달, 목록 → 인라인 지시 → 상세 등)을 한 겹 열 때마다
   * S.navStack 에 토큰을 쌓고 history.pushState({ __inboxNav, seq, layer }) 로 한 칸 민다.
   * v2.5.2 자가치유 원칙:
   *  ① 모든 history 칸의 seq 는 "그 칸에 있을 때의 겹침 깊이(= S.navStack.length)" 로 항상 맞춘다.
   *     (pushState 전·닫기 직후·popstate 처리 직후마다 replaceState 로 현재 칸의 seq 를 다시 확정)
   *  ② 뒤로가기(popstate) 때 seq 가 스택보다 크거나 알 수 없어도, 화면에 열린 겹이 있으면
   *     반드시 한 겹을 닫는다 → "뒤로가기 눌러도 아무 일 없음"이 생기지 않는다.
   *  ③ UI 닫기(← 목록·닫기·배경·Esc·완료): 화면은 먼저 즉시 닫고, 이 칸은 replaceState 로 정리한 뒤
   *     history.go(-n) 으로 쌓인 칸을 치운다(앱이 부른 go 는 navSelfGo 로 표시해 popstate 와 구분).
   *  ④ 겹침 없는 바닥에서 popstate 가 왔는데 화면이 그대로면(상세 열린 채 새로고침 등으로 같은 앱 칸이
   *     겹친 경우) 한 번 더 history.back() 으로 건너뛰어 실제 이전 페이지로 넘어간다. */
  function navState(seq, layer) {
    const o = { __inboxNav: true, seq: seq };
    if (layer) o.layer = layer;
    return o;
  }
  function navDepth() {
    try {
      const st = history.state;
      if (st && st.__inboxNav && typeof st.seq === 'number') return st.seq;
    } catch (e) {}
    return 0;
  }
  function navSyncEntry() {
    // 지금 서 있는 history 칸의 seq 를 스택 길이로 확정(어긋남 자가치유)
    try { history.replaceState(navState(S.navStack.length), ''); } catch (e) {}
  }
  function navInit() {
    S.navStack = [];
    S.navSelfGo = 0;
    S.navBounce = 0;
    navSyncEntry();
  }
  function navPush(token) {
    if (!token) return;
    if (S.navStack[S.navStack.length - 1] === token) { navSyncEntry(); return; }
    navSyncEntry();   // 떠나기 전에 현재 칸을 지금 깊이로 확정
    S.navStack.push(token);
    S.navBounce = 0;
    try { history.pushState(navState(S.navStack.length, token), ''); } catch (e) {}
  }
  function navApplyClose(token) {
    if (!token) return;
    if (token === 'detail') { closeDetailUI(); return; }
    if (token === 'inline') { closeInlineUI(); return; }
    if (token === 'lightbox') { hideLightboxUI(); return; }
    if (token.indexOf('modal:') === 0) {
      const id = token.slice(6);
      hideModalUI(id);
      if (id === 'confirmModal') S.confirmTarget = null;
    }
  }
  function navTopVisibleToken() {
    const lb = $('lightbox');
    if (lb && !lb.hidden) return 'lightbox';
    const ms = document.querySelectorAll('.modal');
    for (let i = 0; i < ms.length; i++) { if (!ms[i].hidden) return 'modal:' + ms[i].id; }
    const dv = $('detailView');
    if (dv && !dv.hidden) return 'detail';
    if (S.inlineId) return 'inline';
    return '';
  }
  function navClose(token) {
    if (!token) return;
    S.navBounce = 0;
    const i = S.navStack.lastIndexOf(token);
    if (i < 0) { navApplyClose(token); navSyncEntry(); return; }
    while (S.navStack.length > i) navApplyClose(S.navStack.pop());   // 화면은 먼저 즉시 닫는다
    const cur = navDepth();
    const want = S.navStack.length;
    if (cur !== want) { try { history.replaceState(navState(want), ''); } catch (e) {} }
    if (cur > want) {
      S.navSelfGo++;
      try { history.go(-(cur - want)); } catch (e) { S.navSelfGo = Math.max(0, S.navSelfGo - 1); }
    }
  }
  function navOnPop(e) {
    let seq = -1;
    try {
      const st = e && e.state;
      if (st && st.__inboxNav && typeof st.seq === 'number') seq = st.seq;
    } catch (err) {}
    const self = S.navSelfGo > 0;
    if (self) S.navSelfGo--;
    let closed = 0;
    if (seq < 0) {
      // 이 앱이 표시하지 않은 칸(이전 문서 등) → 바닥으로 간주해 열린 겹을 모두 닫는다
      while (S.navStack.length) { navApplyClose(S.navStack.pop()); closed++; }
    } else if (seq < S.navStack.length) {
      while (S.navStack.length > seq) { navApplyClose(S.navStack.pop()); closed++; }
    }
    if (!closed && !self) {
      // 깊이가 어긋난 채 뒤로가기가 왔다 — 화면에 열린 겹이 있으면 반드시 한 겹 닫는다
      // (앱이 직접 부른 history.go(-n) 의 도착(self)은 정상 정리이므로 건드리지 않는다)
      const top = navTopVisibleToken();
      if (top) {
        const k = S.navStack.lastIndexOf(top);
        if (k >= 0) S.navStack.splice(k, 1);
        navApplyClose(top);
        closed++;
      }
    }
    navSyncEntry();   // 지금 칸의 seq 를 남은 스택 길이로 확정
    if (!closed && S.navStack.length === 0 && seq <= 0) {
      // 바닥인데 popstate 가 왔다 = 새로고침 등으로 같은 앱 칸이 겹쳐 있음 → 한 번 더 뒤로 가 실제 이전 페이지로
      // (단, UI 닫기로 앱이 직접 부른 go(-n) 의 도착은 건너뛴다. 겹침이 여러 겹이면 연달아 최대 4칸까지)
      const ownGo = self && S.navBounce === 0;
      if (!ownGo && S.navBounce < 4) {
        S.navBounce++;
        S.navSelfGo++;
        try { history.back(); } catch (err) { S.navSelfGo = Math.max(0, S.navSelfGo - 1); }
        return;
      }
    }
    if (closed || seq > 0) S.navBounce = 0;
  }
  function hideModalUI(id) { const m = $(id); if (m) m.hidden = true; }
  function openModalUI(id) {
    const m = $(id);
    if (!m || !m.hidden) return;
    m.hidden = false;
    navPush('modal:' + id);
  }
  function closeModalUI(id) { navClose('modal:' + id); }
  function showLightbox(url, name, alt) {
    S.lightbox = { url: url, name: name };
    $('lbImg').src = url;
    $('lbImg').alt = alt || '';
    $('lightbox').hidden = false;
    navPush('lightbox');
  }
  function hideLightboxUI() {
    const lb = $('lightbox');
    if (lb) lb.hidden = true;
    S.lightbox = null;
  }
  function closeLightbox() { navClose('lightbox'); }

  /* ================= base64 / 암호화 ================= */
  function b64urlToBytes(s) {
    let t = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    const bin = atob(t);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function b64enc(bytes) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function b64dec(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function cat(a, b) { const o = new Uint8Array(a.length + b.length); o.set(a, 0); o.set(b, a.length); return o; }
  async function sha256hex(str) {
    const d = await crypto.subtle.digest('SHA-256', enc.encode(str));
    return Array.from(new Uint8Array(d), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  async function encryptJson(obj, key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(obj)));
    return b64enc(cat(iv, new Uint8Array(ct)));
  }
  async function decryptJson(payload, key) {
    const raw = b64dec(payload);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
    return JSON.parse(dec.decode(pt));
  }
  async function encryptBytes(bytes, key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, bytes);
    return cat(iv, new Uint8Array(ct));
  }
  async function decryptBytes(bytes, key) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    return new Uint8Array(pt);
  }

  function parseSecret(raw) {
    let s = String(raw == null ? '' : raw).trim();
    const m = s.match(/[#&?]key=([A-Za-z0-9_-]{20,})/);
    if (m) s = m[1];
    if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
    try {
      const bytes = b64urlToBytes(s);
      if (bytes.length !== 32) return null;
      return { secret: s, bytes: bytes };
    } catch (e) { return null; }
  }
  async function connect(raw) {
    const p = parseSecret(raw);
    if (!p) return false;
    S.cryptoKey = await crypto.subtle.importKey('raw', p.bytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    S.secret = p.secret;
    S.roomHash = await sha256hex(CFG.roomPrefix + p.secret);
    S.queues = {};
    for (const o of OWNERS) {
      const st = makeQueue(o);
      st.roomHash = await sha256hex(CFG.roomPrefix + p.secret + QUEUE_SUFFIX + st.key);
      S.queues[o] = st;
    }
    return true;
  }

  /* ================= Supabase ================= */
  function apiHeaders(extra) {
    const h = { apikey: CFG.anonKey, Authorization: 'Bearer ' + CFG.anonKey };
    if (extra) for (const k in extra) h[k] = extra[k];
    return h;
  }
  async function insertRow(rowObj) {
    const res = await fetch(CFG.url + '/rest/v1/' + CFG.table, {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify(rowObj)
    });
    if (!res.ok) throw new Error('DB_' + res.status);
    const out = await res.json();
    return out && out[0];
  }
  async function deleteRow(id) {
    const res = await fetch(CFG.url + '/rest/v1/' + CFG.table + '?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE', headers: apiHeaders()
    });
    if (!res.ok) throw new Error('DB_' + res.status);
    return true;
  }
  async function fetchRoomRows(roomHash) {
    const url = CFG.url + '/rest/v1/' + CFG.table +
      '?select=id,kind,payload,file_path,file_size,created_at&room_hash=eq.' + encodeURIComponent(roomHash) +
      '&order=created_at.asc&limit=' + CFG.limit;
    const res = await fetch(url, { headers: apiHeaders(), cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP_' + res.status);
    return res.json();
  }
  async function storagePut(path, blob) {
    return fetch(CFG.url + '/storage/v1/object/' + CFG.bucket + '/' + path, {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/octet-stream', 'x-upsert': 'true', 'cache-control': '3600' }),
      body: blob
    });
  }
  async function storageGet(path) {
    return fetch(CFG.url + '/storage/v1/object/' + CFG.bucket + '/' + path, { headers: apiHeaders(), cache: 'no-store' });
  }
  async function storageDel(path) {
    return fetch(CFG.url + '/storage/v1/object/' + CFG.bucket + '/' + path, { method: 'DELETE', headers: apiHeaders() });
  }

  /* ================= IndexedDB (오프라인 첨부 대기) ================= */
  function idbOpen() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no-idb')); return; }
      const r = indexedDB.open(CFG.idbName, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(CFG.idbStore)) r.result.createObjectStore(CFG.idbStore); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('idb-open')); };
    });
  }
  async function idbPut(key, blob) {
    try {
      const db = await idbOpen();
      await new Promise(function (res, rej) {
        const tx = db.transaction(CFG.idbStore, 'readwrite');
        tx.objectStore(CFG.idbStore).put(blob, key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    } catch (e) { S.memBlobs.set(key, blob); }
  }
  async function idbGet(key) {
    if (S.memBlobs.has(key)) return S.memBlobs.get(key);
    try {
      const db = await idbOpen();
      return await new Promise(function (res, rej) {
        const tx = db.transaction(CFG.idbStore, 'readonly');
        const rq = tx.objectStore(CFG.idbStore).get(key);
        rq.onsuccess = function () { res(rq.result || null); };
        rq.onerror = function () { rej(rq.error); };
      });
    } catch (e) { return null; }
  }
  async function idbDel(key) {
    S.memBlobs.delete(key);
    try {
      const db = await idbOpen();
      await new Promise(function (res, rej) {
        const tx = db.transaction(CFG.idbStore, 'readwrite');
        tx.objectStore(CFG.idbStore).delete(key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    } catch (e) { /* ignore */ }
  }

  /* ================= 로컬 저장 (지시 채팅) ================= */
  function normalizeMsg(m) {
    const o = {
      localId: String(m.localId || uuid()),
      id: m.id || null,
      kind: (m.kind === 'image' || m.kind === 'file') ? m.kind : 'text',
      text: typeof m.text === 'string' ? m.text : '',
      to: normOwner(m.to),
      tos: normTos(m.tos),   // v2.5.2: 복수 담당이면 담당 비서 전체(주 담당 포함, 2명 이상)
      itemId: m.itemId ? String(m.itemId) : '',
      itemTitle: typeof m.itemTitle === 'string' ? m.itemTitle : '',
      name: typeof m.name === 'string' ? m.name : '',
      mime: typeof m.mime === 'string' ? m.mime : '',
      size: Number(m.size) || 0,
      ts: Number(m.ts) || Date.now(),
      createdAt: m.createdAt || null,
      filePath: m.filePath || null,
      fileSize: Number(m.fileSize) || 0,
      // v2.3.1: 이 말풍선이 어느 입력창의 초안에서 보내졌는지('chat' | 'item:<id>')와 보낸 원문
      draftTarget: (m.draftTarget === 'chat' || /^(item|inline):.+/.test(String(m.draftTarget || ''))) ? m.draftTarget : '',
      draftRaw: typeof m.draftRaw === 'string' ? m.draftRaw : '',
      status: m.status || (m.id ? 'saved' : 'offline')
    };
    if (!o.id && o.status === 'sending') o.status = 'offline';   // 새로고침으로 끊긴 전송은 다시 대기
    if (o.id) o.status = 'saved';
    return o;
  }
  function loadLocalData() {
    try {
      const raw = localStorage.getItem(CFG.dataLS);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.messages)) S.messages = d.messages.map(normalizeMsg);
    } catch (e) { /* ignore */ }
    S.messages.sort(function (a, b) { return msgTime(a) - msgTime(b); });
  }
  function persist() {
    try {
      localStorage.setItem(CFG.dataLS, JSON.stringify({ v: 1, messages: S.messages }));
    } catch (e) { /* ignore */ }
  }
  function updateMsg(localId, patch) {
    const m = S.messages.find(function (x) { return x.localId === localId; });
    if (!m) return null;
    for (const k in patch) m[k] = patch[k];
    persist();
    return m;
  }

  /* ================= v2.3.1: 미전송 초안 자동 저장 (localStorage) ================= */
  // 입력창에 타이핑한 텍스트를 input 이벤트마다 즉시 localStorage에 저장해 두고,
  // 새로고침·새 탭·앱 재실행·탭 메모리 해제 뒤에도 해당 항목/채팅을 열면 그대로 되살린다.
  // 초안은 서버 전송이 실제로 성공(flushMessage 저장 완료)했을 때만 지운다.
  function draftGetChat() {
    try { return localStorage.getItem(CFG.draftChatLS) || ''; } catch (e) { return ''; }
  }
  function draftSetChat(raw) {
    try {
      if (raw) localStorage.setItem(CFG.draftChatLS, raw);
      else localStorage.removeItem(CFG.draftChatLS);
    } catch (e) { /* 저장 공간 부족 등은 조용히 무시 */ }
  }
  function draftGetItem(id) {
    if (!id) return '';
    try { return localStorage.getItem(CFG.draftItemLS + id) || ''; } catch (e) { return ''; }
  }
  function draftSetItem(id, raw) {
    if (!id) return;
    try {
      if (raw) localStorage.setItem(CFG.draftItemLS + id, raw);
      else localStorage.removeItem(CFG.draftItemLS + id);
    } catch (e) { /* ignore */ }
  }
  // v2.5.0: 카드 인라인 지시 입력창 초안 (상세 코멘트 초안과 따로 둔다)
  function draftGetInline(id) {
    if (!id) return '';
    try { return localStorage.getItem(CFG.draftInlineLS + id) || ''; } catch (e) { return ''; }
  }
  function draftSetInline(id, raw) {
    if (!id) return;
    try {
      if (raw) localStorage.setItem(CFG.draftInlineLS + id, raw);
      else localStorage.removeItem(CFG.draftInlineLS + id);
    } catch (e) { /* ignore */ }
  }
  function draftTargetOfMsg(m) { return (m && m.draftTarget) ? m.draftTarget : ''; }
  // 같은 대상에 같은 글이 아직 전송 대기(미저장 말풍선)로 남아 있으면 입력창에 다시 채우지 않는다.
  function draftPendingSame(target, raw) {
    const text = cleanText(raw || '');
    if (!text) return false;
    return S.messages.some(function (m) {
      if (m.id || m.status === 'saved') return false;
      if (draftTargetOfMsg(m) === target) return m.text === text;
      if (draftTargetOfMsg(m)) return false;
      // v2.3.1 이전에 만들어진 대기 말풍선은 대상 표시가 없다 — itemId로 짐작한다.
      if (target === 'chat') return !m.itemId && m.text === text;
      if (target.indexOf('inline:') === 0) return m.itemId === target.slice(7) && m.text === text;
      return target.indexOf('item:') === 0 && m.itemId === target.slice(5) && m.text === text;
    });
  }
  // 전송 성공: 보낸 원문이 그대로 남아 있는 초안만 지운다(그 사이 새로 입력한 글은 지우지 않음).
  function draftSettleSent(m) {
    if (!m) return;
    const target = draftTargetOfMsg(m);
    if (!target) return;
    const rawSent = String(m.draftRaw == null ? '' : m.draftRaw);
    if (!rawSent) return;
    if (target === 'chat') {
      if (draftGetChat() === rawSent) draftSetChat('');
    } else if (target.indexOf('item:') === 0) {
      const id = target.slice(5);
      if (draftGetItem(id) === rawSent) draftSetItem(id, '');
    } else if (target.indexOf('inline:') === 0) {
      const id = target.slice(7);
      if (draftGetInline(id) === rawSent) draftSetInline(id, '');
    }
  }
  // 앱 전환·탭 숨김·페이지 이탈 때 현재 입력창 값을 한 번 더 확실히 저장한다.
  function captureDrafts() {
    if (!S.loaded) return;   // 아직 앱이 열리기 전(게이트 화면)에는 저장된 초안을 건드리지 않는다
    const ci = $('input');
    if (ci) {
      if (ci.value) draftSetChat(ci.value);
      else if (!draftPendingSame('chat', draftGetChat())) draftSetChat('');
    }
    const dv = $('detailView');
    const di = $('dInput');
    if (S.detailId && di && dv && !dv.hidden) {
      const target = 'item:' + S.detailId;
      if (di.value) draftSetItem(S.detailId, di.value);
      else if (!draftPendingSame(target, draftGetItem(S.detailId))) draftSetItem(S.detailId, '');
    }
    const ii = $('iiInput');
    if (S.inlineId && ii) {
      const itarget = 'inline:' + S.inlineId;
      if (ii.value) draftSetInline(S.inlineId, ii.value);
      else if (!draftPendingSame(itarget, draftGetInline(S.inlineId))) draftSetInline(S.inlineId, '');
    }
  }
  function restoreChatDraft() {
    const input = $('input');
    if (!input) return;
    if (!input.value) {
      const raw = draftGetChat();
      if (raw && !draftPendingSame('chat', raw)) input.value = raw;
    }
    autosize(input);
    updateSendBtn();
  }

  /* ================= 확인 대기 큐 (v2.2: 비서별 독립 큐 3개) ================= */
  // v2.0: 씨앗 항목을 앱 파일에 넣지 않는다 (공개 저장소에 실제 업무 내용이 평문으로 남지 않게).
  // v2.2: 확인 대기 큐는 비서별 독립 방(room_hash = SHA-256("secretary-inbox-v1:" + secret + ":queue:" + key))
  //       에 각각 저장한다. 한 비서의 큐를 올리거나 고칠 때 다른 비서의 큐 행은 건드리지 않는다.
  //       지시 말풍선·수거 ack 는 기존 방(S.roomHash)을 그대로 쓴다.
  function initialSeed() { return []; }

  function makeQueue(owner) {
    return {
      owner: owner, key: QUEUE_KEYS[owner], roomHash: '',
      items: [], rev: 0, updatedAt: null, rowId: null,
      dirty: false, ready: false, ver: 0, pushedVer: -1,
      pushBusy: false, pushAgain: false, otherRows: [], timer: null
    };
  }
  function queueOwnerOf(owner) {
    return OWNERS.indexOf(owner) >= 0 ? owner : '똑띠';
  }
  function normalizeQueueItems(owner, rawItems) {
    if (!Array.isArray(rawItems)) return [];
    const out = [];
    rawItems.forEach(function (x) {
      const it = cleanItem(x);
      if (it) { it.owner = owner; it.owners = cleanOwners(it.owners, owner); out.push(it); }
    });
    return out;
  }
  function mergeItems() {
    if (!S.queues) { S.items = []; return; }
    const tagged = [];
    OWNERS.forEach(function (o, oi) {
      const st = S.queues[o];
      if (!st) return;
      st.items.forEach(function (it, i) { tagged.push({ it: it, oi: oi, i: i }); });
    });
    tagged.sort(function (a, b) {
      const d = (Number(b.it.addedAt) || 0) - (Number(a.it.addedAt) || 0);
      if (d) return d;
      return (a.oi - b.oi) || (a.i - b.i);
    });
    S.items = tagged.map(function (x) { return x.it; });
  }
  function cleanLinks(raw) {
    const out = [], seen = new Set();
    if (!Array.isArray(raw)) return out;
    raw.slice(0, 24).forEach(function (r) {
      let url = '', label = '';
      if (typeof r === 'string') url = r;
      else if (r && typeof r === 'object') { url = r.url || r.href || ''; label = r.label || r.title || ''; }
      url = String(url || '').trim().slice(0, 500);
      if (!/^https?:\/\//i.test(url) || seen.has(url)) return;
      seen.add(url);
      out.push({ url: url, label: String(label || '').replace(/\s+/g, ' ').trim().slice(0, 80) });
    });
    return out.slice(0, 12);
  }
  function cleanAttachments(raw) {
    const out = [], seen = new Set();
    if (!Array.isArray(raw)) return out;
    raw.slice(0, 20).forEach(function (a) {
      if (!a || typeof a !== 'object') return;
      const sp = String(a.storage_path || '').trim().slice(0, 400);
      if (!sp || sp.charAt(0) === '/' || sp.split('/').indexOf('..') >= 0 || seen.has(sp)) return;
      seen.add(sp);
      let pt = ['html', 'pdf', 'image', 'file'].indexOf(a.preview_type) >= 0 ? a.preview_type : '';
      const nm = String(a.name || '').slice(0, 120);
      const mime = String(a.mime || 'application/octet-stream').slice(0, 80);
      if (!pt) pt = (/^text\/html/i.test(mime) || /\.html?$/i.test(nm)) ? 'html' : (/^application\/pdf/i.test(mime) || /\.pdf$/i.test(nm)) ? 'pdf' : (/^image\//i.test(mime) ? 'image' : 'file');
      out.push({
        id: String(a.id || ('att-' + (strHash(sp + '|' + nm).replace(/[^0-9a-z]/gi, '') + '00000000').slice(0, 8))).slice(0, 60),   // v2.5.2: id 가 없으면 매 폴링 랜덤 uuid 대신 경로·이름 해시로 고정
        name: nm || 'file',
        mime: mime,
        size: Math.max(0, Number(a.size) || 0),
        storage_path: sp,
        iv: String(a.iv || '').slice(0, 64),
        preview_type: pt
      });
    });
    return out;
  }
  function cleanItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = String(raw.title == null ? '' : raw.title).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!title) return null;
    let link = String(raw.link == null ? '' : raw.link).trim().slice(0, 500);
    if (link && !/^https?:\/\//i.test(link)) link = '';
    const body = String(raw.body_md == null ? '' : raw.body_md).replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').slice(0, CFG.bodyMax);
    return {
      id: String(raw.id || ('it-' + uuid().slice(0, 8))).slice(0, 80),
      owner: normOwner(raw.owner),
      owners: cleanOwners(raw.owners, raw.owner),   // v2.5.2: 담당 복수 지정(없으면 [owner])
      state: normReviewState(raw.state != null ? raw.state : raw.reviewState),   // v2.5.2: 확인 상태(없으면 '' → 추론)
      title: title,
      memo: String(raw.memo == null ? '' : raw.memo).replace(/\s+/g, ' ').trim().slice(0, 600),
      link: link,
      linkLabel: String(raw.linkLabel == null ? '' : raw.linkLabel).trim().slice(0, 60),
      addedAt: Number(raw.addedAt) || Date.now(),
      body_md: body,
      links: cleanLinks(raw.links),
      attachments: cleanAttachments(raw.attachments)
    };
  }
  function loadLocalQueues() {
    try {
      const raw = localStorage.getItem(CFG.queuesLS);
      if (!raw || !S.queues) return false;
      const d = JSON.parse(raw);
      if (!d || !d.queues) return false;
      let any = false;
      for (const o of OWNERS) {
        const q = d.queues[o], st = S.queues[o];
        if (!q || !st) continue;
        st.items = normalizeQueueItems(o, q.items);
        st.rev = Number(q.rev) || 0;
        st.dirty = !!q.dirty;
        st.updatedAt = q.updatedAt || null;
        st.rowId = q.rowId || null;
        st.ver = Number(q.ver) || 0;
        st.ready = true;
        st.pushedVer = (st.rev > 0 && !st.dirty) ? st.ver : -1;
        any = true;
      }
      mergeItems();
      return any;
    } catch (e) { return false; }
  }
  function persistQueues() {
    try {
      if (!S.queues) return;
      const out = { v: 2, queues: {} };
      for (const o of OWNERS) {
        const st = S.queues[o];
        out.queues[o] = {
          items: st.items, rev: st.rev, dirty: st.dirty,
          updatedAt: st.updatedAt, rowId: st.rowId, ver: st.ver
        };
      }
      localStorage.setItem(CFG.queuesLS, JSON.stringify(out));
    } catch (e) { /* ignore */ }
  }
  function scheduleQueuePush(owner) {
    const st = S.queues && S.queues[owner];
    if (!st || st.timer) return;
    st.timer = setTimeout(function () {
      st.timer = null;
      if (S.loaded && S.cryptoKey && (st.dirty || st.pushedVer !== st.ver)) pushQueue(owner);
    }, 30);
  }
  async function pushQueue(owner) {
    const st = S.queues && S.queues[owner];
    if (!S.cryptoKey || !st || !st.ready || !st.roomHash) return false;
    if (st.pushBusy) { st.pushAgain = true; return false; }
    if (!navigator.onLine) { st.dirty = true; persistQueues(); updateConn(); return false; }
    st.pushBusy = true;
    const pushedVer = st.ver;
    const rev = st.rev + 1;
    const updatedAt = new Date().toISOString();
    const oldIds = [];
    if (st.rowId) oldIds.push(st.rowId);
    (st.otherRows || []).forEach(function (id) { if (id && oldIds.indexOf(id) < 0) oldIds.push(id); });
    try {
      const items = st.items.map(function (it) { return Object.assign({}, it, { owner: owner }); });
      const payload = await encryptJson({
        v: 2, type: 'queue', rev: rev, updatedAt: updatedAt, by: 'app', owner: st.key, items: items
      }, S.cryptoKey);
      const row = await insertRow({ room_hash: st.roomHash, kind: 'queue', payload: payload, file_size: 0 });
      st.rev = rev;
      st.updatedAt = updatedAt;
      st.rowId = (row && row.id) ? row.id : st.rowId;
      st.dirty = false;
      st.pushedVer = pushedVer;
      st.otherRows = [];
      persistQueues();
      oldIds.forEach(function (id) { if (id && id !== st.rowId) deleteRow(id).catch(function () {}); });
      updateConn();
      return true;
    } catch (e) {
      st.dirty = true;
      persistQueues();
      updateConn();
      return false;
    } finally {
      st.pushBusy = false;
      if (st.pushAgain) {
        st.pushAgain = false;
        setTimeout(function () {
          if (S.loaded && (st.pushedVer !== st.ver || st.dirty)) pushQueue(owner);
        }, 60);
      }
    }
  }
  function queueChanged(owner) {
    const o = queueOwnerOf(owner), st = S.queues && S.queues[o];
    if (!st) return;
    st.ver++;
    mergeItems();
    persistQueues();
    renderQueue();
    updateCounts();
    updateConn();
    pushQueue(o);
  }
  function anyQueueDirty() {
    if (!S.queues) return false;
    return OWNERS.some(function (o) {
      const st = S.queues[o];
      return !!(st && (st.dirty || (st.ready && st.pushedVer !== st.ver)));
    });
  }
  function purgeAttachments(item) {
    if (!item || !item.attachments || !item.attachments.length) return;
    const owner = queueOwnerOf(item.owner);
    const st = S.queues && S.queues[owner];
    if (!navigator.onLine || !st || st.dirty || st.pushBusy) return;   // 서버 큐 반영이 확인되기 전에는 보관
    item.attachments.forEach(function (a) {
      if (!a.storage_path) return;
      // 다른 비서의 큐가 아직 같은 첨부를 가리키면 지우지 않는다
      let used = false;
      OWNERS.forEach(function (o) {
        if (used) return;
        const q = S.queues[o];
        if (q.items.some(function (it) { return (it.attachments || []).some(function (x) { return x.storage_path === a.storage_path; }); })) used = true;
      });
      if (used) return;
      storageDel(a.storage_path).then(function (r) {
        if (r && (r.ok || r.status === 404)) {
          const c = S.attCache.get(a.storage_path);
          if (c && c.url) { try { URL.revokeObjectURL(c.url); } catch (e) {} }
          S.attCache.delete(a.storage_path);
        }
      }).catch(function () {});
    });
  }
  function completeItem(id) {
    const found = S.items.find(function (x) { return x.id === id; });
    if (!found) return;
    const owner = queueOwnerOf(found.owner);
    const st = S.queues && S.queues[owner];
    if (!st) return;
    const idx = st.items.findIndex(function (x) { return x.id === id; });
    if (idx < 0) return;
    const item = st.items.splice(idx, 1)[0];
    queueChanged(owner);
    if (S.detailId === id) closeDetail();
    S.undoState = { item: item, index: idx, owner: owner };
    clearTimeout(S.undoTimer);
    const self = S.undoState;
    S.undoTimer = setTimeout(function () {
      if (S.undoState === self) { S.undoState = null; purgeAttachments(item); }
    }, 6000);
    toast('\u2018' + truncate(item.title, 20) + '\u2019 완료 처리했어요', 6000, '되돌리기', undoComplete);
  }
  function undoComplete() {
    clearTimeout(S.undoTimer);
    const ud = S.undoState;
    S.undoState = null;
    if (!ud) { hideToast(); return; }
    const st = S.queues && S.queues[ud.owner];
    if (!st) { hideToast(); return; }
    const idx = Math.max(0, Math.min(ud.index, st.items.length));
    st.items.splice(idx, 0, ud.item);
    hideToast();
    queueChanged(ud.owner);
    toast('되돌렸어요', 1700);
  }
  function addItem(owner, title, memo, link) {
    const o = queueOwnerOf(owner);
    const item = cleanItem({ id: 'it-' + uuid().slice(0, 8), owner: o, title: title, memo: memo, link: link, linkLabel: '', addedAt: Date.now() });
    if (!item) return null;
    item.owner = o;
    S.queues[o].items.unshift(item);
    queueChanged(o);
    return item;
  }

  /* ================= 담당 변경 (v2.4.0 → v2.5.2 복수 담당) ================= */
  // 카드·상세의 담당 비서 토글 칩(똑띠 · 단디 · 야무) — 여러 명 동시 선택 가능(최소 1명)
  function buildAssigneeSwitch(owners) {
    const list = Array.isArray(owners) ? owners : (owners ? [owners] : []);
    const box = document.createElement('div');
    box.className = 'seg assign-switch';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '담당 비서 변경(여러 명 선택 가능)');
    OWNERS.forEach(function (o) {
      const on = list.indexOf(o) >= 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn' + (on ? ' on' : '');
      b.dataset.act = 'assign';
      b.dataset.owner = o;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const dot = document.createElement('i');
      dot.className = 'cd ' + CD_CLS[o];
      b.appendChild(dot);
      b.appendChild(document.createTextNode(o));
      box.appendChild(b);
    });
    return box;
  }
  function roJosa(name) {
    const s = String(name || '');
    const c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return '로';
    return ((c - 0xAC00) % 28) ? '으로' : '로';
  }
  function applyDetailAsg(owners) {
    const list = Array.isArray(owners) ? owners : (owners ? [owners] : []);
    const box = $('detailAsg');
    if (!box) return;
    box.querySelectorAll('button[data-owner]').forEach(function (b) {
      const on = list.indexOf(b.dataset.owner) >= 0;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  // v2.5.2: 담당 비서 배지를 한 줄에 나란히(상징색 점 + 이름) — 공동 담당이면 모두 표시
  function renderOwnerBadges(container, owners, badgeCls) {
    if (!container) return;
    container.textContent = '';
    const list = (Array.isArray(owners) && owners.length) ? owners : ['똑띠'];
    list.forEach(function (o) {
      const sp = document.createElement('span');
      sp.className = (badgeCls || 'badge') + ' b-' + OWNER_CLS[queueOwnerOf(o)];
      sp.dataset.owner = o;
      const bd = document.createElement('i'); bd.className = 'bd';
      const nm = document.createElement('span'); nm.textContent = o;
      sp.appendChild(bd); sp.appendChild(nm);
      container.appendChild(sp);
    });
  }
  function pushOwnerNote(item, prevOwners, nextOwners) {
    if (!item) return;
    const from = ownersLabel(prevOwners), to = ownersLabel(nextOwners);
    if (from === to) return;
    const rcpt = recipientOf(item);
    // 기존 방(지시·코멘트 스트림)에 항목 코멘트로 암호화 저장 → collect.py 가 그대로 수거한다
    sendTextMessage('담당 변경: ' + from + ' → ' + to, rcpt.to, { itemId: item.id, itemTitle: item.title, tos: rcpt.tos });
  }
  function refreshDetailOwnerUI(item) {
    if (!item) return;
    const ow = ownersOf(item);
    renderOwnerBadges($('detailBadge'), ow);
    renderOwnerBadges($('detailToBadge'), ow);
    applyDetailAsg(ow);
  }
  // 항목의 담당(owners)을 바꾼다. 주 담당(owner)이 바뀌면 그 비서의 큐로 항목을 옮긴다(다른 큐는 건드리지 않음).
  // 모든 필드(state·첨부 메타 포함)를 그대로 보존한다.
  function applyItemOwners(id, nextOwners, preferPrimary) {
    const it = S.items.find(function (x) { return x.id === id; });
    if (!it || !S.queues) return null;
    const next = OWNERS.filter(function (o) { return (nextOwners || []).indexOf(o) >= 0; });
    if (!next.length) return null;   // 담당은 최소 1명
    const curPrimary = queueOwnerOf(it.owner);
    let nextPrimary;
    if (preferPrimary && next.indexOf(preferPrimary) >= 0) nextPrimary = preferPrimary;
    else if (next.indexOf(curPrimary) >= 0) nextPrimary = curPrimary;
    else nextPrimary = next[0];
    const curSt = S.queues[curPrimary];
    const idx = curSt.items.findIndex(function (x) { return x.id === id; });
    if (idx < 0) return null;
    let item = curSt.items[idx];
    const prevOwners = ownersOf(item).slice();
    if (nextPrimary === curPrimary) {
      item.owner = curPrimary;
      item.owners = next;
      queueChanged(curPrimary);
    } else {
      item = curSt.items.splice(idx, 1)[0];
      item.owner = nextPrimary;
      item.owners = next;
      S.queues[nextPrimary].items.unshift(item);
      // 올리는 동안 폴링이 옛 서버 상태로 덮지 않도록 두 큐 모두 로컬 변경 있음으로 표시
      curSt.dirty = true;
      S.queues[nextPrimary].dirty = true;
      // 첨부가 어느 큐에도 없는 순간이 없도록 대상 큐부터 새 rev로 올린다
      queueChanged(nextPrimary);
      queueChanged(curPrimary);
    }
    if (S.detailId === id) {
      refreshDetailOwnerUI(item);
      S.detailSig = detailItemSig(item);
    }
    return { item: item, owners: next, primary: nextPrimary, prevOwners: prevOwners };
  }
  // 담당 토글(카드·상세 스위치) — 켜고 끄기, 최소 1명 유지, 6초 되돌리기
  function toggleItemOwner(id, who) {
    const it = S.items.find(function (x) { return x.id === id; });
    if (!it || !S.queues) return false;
    const o = queueOwnerOf(who);
    const cur = ownersOf(it);
    const had = cur.indexOf(o) >= 0;
    if (had && cur.length === 1) {
      toast('담당은 최소 한 명은 있어야 해요.', 2200);
      return false;
    }
    const next = had ? cur.filter(function (x) { return x !== o; }) : OWNERS.filter(function (x) { return x === o || cur.indexOf(x) >= 0; });
    const prevPrimary = queueOwnerOf(it.owner);
    const res = applyItemOwners(id, next, prevPrimary);
    if (!res) return false;
    pushOwnerNote(res.item, cur, next);
    toast('담당을 ' + ownersLabel(next) + '로 변경했습니다', 6000, '되돌리기', function () {
      const back = applyItemOwners(id, cur, prevPrimary);
      if (!back) { hideToast(); return; }
      pushOwnerNote(back.item, next, cur);
      toast('담당을 ' + ownersLabel(cur) + '로 되돌렸습니다', 2200);
    });
    return true;
  }

  /* ================= 수거(ack) ================= */
  function latestAck() {
    let best = null;
    for (const a of S.acks) {
      if (isNaN(a.upto)) continue;
      if (!best || a.upto > best.upto) best = a;
    }
    return best;
  }
  function isCollected(m, ack) {
    return !!(ack && m.createdAt && Date.parse(m.createdAt) <= ack.upto);
  }

  /* ================= 변동 감지 시그니처 (v2.3) ================= */
  // 폴링 때마다 통째로 다시 그리지 않기 위해, 실제로 바뀐 경우에만 다른 문자열이 되게 한다.
  function computeMsgsSig() {
    const ack = latestAck();
    let s = 'A' + (ack ? (ack.rowId + ':' + ack.upto) : '') + '|';
    for (const m of S.messages) {
      s += [m.localId, m.id || '', m.kind, m.status, m.to, (m.tos || []).join('/'), m.itemId || '', m.itemTitle || '',
            strHash(m.text), m.ts, m.createdAt || '', m.filePath || '', m.name || '', m.mime || '',
            m.size || 0, m.fileSize || 0].join(',') + ';';
    }
    return s;
  }
  function computeItemsSig() {
    let s = '';
    if (!S.queues) return s;
    for (const o of OWNERS) {
      const st = S.queues[o];
      if (!st) continue;
      s += o + ':' + st.rev + ':' + (st.updatedAt || '') + ':' + (st.rowId || '') + '|';
      for (const it of st.items) {
        s += [it.id, it.owner, (it.owners || []).join('/'), it.state || '', it.title, it.memo, it.link, it.linkLabel, it.addedAt,
              strHash(it.body_md || ''),
              (it.links || []).map(function (l) { return l.url + '~' + l.label; }).join('^'),
              (it.attachments || []).map(function (a) {
                return [a.id, a.name, a.mime, a.size, a.storage_path, a.iv, a.preview_type].join('~');
              }).join('^')
        ].join(',') + ';';
      }
      s += '#';
    }
    return s;
  }
  function computeCommentsSig() {
    const counts = {};
    for (const m of S.messages) {
      if (m.itemId) counts[m.itemId] = (counts[m.itemId] || 0) + 1;
    }
    return JSON.stringify(counts);
  }

  /* ================= 불러오기(pull) ================= */
  async function pull() {
    if (!S.cryptoKey || !S.roomHash) return false;
    if (!navigator.onLine) { S.online = false; updateConn(); return false; }
    if (S.pullBusy) return false;
    S.pullBusy = true;
    try {
      const hashes = [S.roomHash].concat(OWNERS.map(function (o) { return S.queues[o].roomHash; }));
      const groups = await Promise.all(hashes.map(function (h) { return fetchRoomRows(h); }));

      const serverMsgs = [];
      const seen = new Set();
      const acks = [];
      const legacyQueues = [];
      // 1) 기존 방: 지시 말풍선 · ack · (마이그레이션 전) 단일 레거시 큐
      for (const row of groups[0]) {
        let p = null;
        try { p = await decryptJson(row.payload, S.cryptoKey); } catch (e) { continue; }
        if (!p || typeof p !== 'object') continue;
        if (p.type === 'queue') {
          const qitems = Array.isArray(p.items) ? p.items.map(cleanItem).filter(Boolean) : [];
          legacyQueues.push({
            rowId: row.id, rev: Number(p.rev) || 0, updatedAt: p.updatedAt || row.created_at,
            createdAt: row.created_at, createdTs: Date.parse(row.created_at) || 0, by: p.by || '', items: qitems
          });
          continue;
        }
        if (row.kind === 'ack' || p.type === 'collected') {
          const up = Date.parse(p.upto || '');
          if (!isNaN(up)) acks.push({ rowId: row.id, upto: up, uptoIso: p.upto, by: p.by || '똑띠' });
          continue;
        }
        const lid = String(p.cid || p.id || row.id);
        if (seen.has(lid)) continue;              // 같은 cid 중복 행은 하나만 표시
        seen.add(lid);
        serverMsgs.push({
          localId: lid,
          id: row.id,
          kind: row.kind === 'image' ? 'image' : (row.kind === 'file' ? 'file' : 'text'),
          text: typeof p.text === 'string' ? p.text : '',
          to: normOwner(p.to),
          tos: normTos(p.tos),   // v2.5.2: 복수 담당 지시
          itemId: p.itemId ? String(p.itemId) : '',
          itemTitle: typeof p.itemTitle === 'string' ? p.itemTitle : '',
          name: p.name || '', mime: p.mime || '', size: Number(p.size) || 0,
          ts: Number(p.ts) || Date.parse(row.created_at) || Date.now(),
          createdAt: row.created_at,
          filePath: row.file_path || null,
          fileSize: Number(row.file_size) || 0,
          status: 'saved'
        });
      }
      // 아직 서버에 올라가지 못한 로컬 대기 말풍선은 그대로 유지
      const pending = S.messages.filter(function (m) { return !m.id && !seen.has(m.localId); });
      for (const m of pending) { if (m.status === 'sending') m.status = 'offline'; }
      S.messages = serverMsgs.concat(pending);
      S.messages.sort(function (a, b) { return msgTime(a) - msgTime(b); });
      S.acks = acks;
      // 서버에 올라간 첨부는 IndexedDB 대기본 정리
      for (const lid of seen) {
        const m = S.messages.find(function (x) { return x.localId === lid; });
        if (m && m.id && (m.kind === 'image' || m.kind === 'file')) idbDel(lid);
      }

      // 2) 비서별 독립 큐 방: 각 방에는 그 비서의 큐 행만 있다
      legacyQueues.sort(function (a, b) { return (b.rev - a.rev) || (b.createdTs - a.createdTs); });
      let legacySplit = null, legacyRev = 0, legacyUpdatedAt = null;
      if (legacyQueues.length) {
        const lq = legacyQueues[0];
        legacyRev = lq.rev; legacyUpdatedAt = lq.updatedAt;
        legacySplit = {};
        OWNERS.forEach(function (o) { legacySplit[o] = []; });
        lq.items.forEach(function (it) {
          const o = OWNERS.indexOf(it.owner) >= 0 ? it.owner : '똑띠';
          it.owner = o;
          legacySplit[o].push(it);
        });
      }
      for (let oi = 0; oi < OWNERS.length; oi++) {
        const o = OWNERS[oi];
        const st = S.queues[o];
        const qs = [];
        for (const row of groups[oi + 1]) {
          let p = null;
          try { p = await decryptJson(row.payload, S.cryptoKey); } catch (e) { continue; }
          if (!p || typeof p !== 'object' || p.type !== 'queue') continue;
          qs.push({
            rowId: row.id, rev: Number(p.rev) || 0, updatedAt: p.updatedAt || row.created_at,
            createdAt: row.created_at, createdTs: Date.parse(row.created_at) || 0, by: p.by || '',
            items: normalizeQueueItems(o, p.items)
          });
        }
        qs.sort(function (a, b) { return (b.rev - a.rev) || (b.createdTs - a.createdTs); });
        let sq = qs[0] || null;
        let fromLegacy = false;
        if (!sq && legacySplit) {
          // v2.2 마이그레이션 전 과도기: 레거시 단일 큐를 비서별로 나눠 보여주기만 한다(쓰기는 자기 큐 방에 새 행으로)
          sq = { rowId: null, rev: legacyRev, updatedAt: legacyUpdatedAt, items: legacySplit[o].slice() };
          fromLegacy = true;
        }
        if (sq) {
          const localWins = (st.dirty && st.rev >= sq.rev) || st.rev > sq.rev;
          if (localWins) {
            // 아직 못 올린 로컬 변경이 있거나 로컬이 더 최신. 올릴 변경이 남아 있을 때만 다시 올린다.
            st.otherRows = qs.map(function (q) { return q.rowId; }).filter(function (id) { return id && id !== st.rowId; });
            if ((st.dirty || st.pushedVer !== st.ver) && !st.pushBusy) scheduleQueuePush(o);
          } else {
            st.items = sq.items;
            st.rev = sq.rev;
            st.updatedAt = sq.updatedAt;
            st.rowId = sq.rowId;
            st.dirty = false;
            st.pushedVer = st.ver;
            st.ready = true;
            st.otherRows = [];
            if (!fromLegacy) qs.forEach(function (q) { if (q.rowId && q.rowId !== sq.rowId) deleteRow(q.rowId).catch(function () {}); });
          }
        } else {
          if (!st.ready) {
            st.items = initialSeed();
            st.rev = 0; st.dirty = false; st.rowId = null; st.ready = true; st.pushedVer = st.ver;
          } else if (!st.dirty) {
            st.pushedVer = st.ver;
          }
          // 서버에 큐 행이 하나도 없으면 빈 큐를 밀어 넣지 않고, 항목·변경이 생길 때(rev 1) 올라가게 둔다.
          if (st.dirty && !st.pushBusy) scheduleQueuePush(o);
        }
      }
      mergeItems();
      persistQueues();

      S.dbError = false;
      S.online = true;
      persist();

      // v2.3: 실제로 바뀐 것만 다시 그린다.
      // 같은 데이터로 목록·상세·미리보기 iframe(srcdoc)을 재생성하지 않아 스크롤이 튀지 않는다.
      const msgsSig = computeMsgsSig();
      const itemsSig = computeItemsSig();
      const cmtSig = computeCommentsSig();
      const msgsChanged = msgsSig !== S.sigMsgs;
      const itemsChanged = itemsSig !== S.sigItems;
      const cmtChanged = cmtSig !== S.sigCmt;
      S.sigMsgs = msgsSig;
      S.sigItems = itemsSig;
      S.sigCmt = cmtSig;

      if (msgsChanged) render();                       // 지시 채팅 목록만
      if (itemsChanged || cmtChanged) renderQueue();   // 카드 배지·목록 (스크롤은 보존)
      if (msgsChanged || itemsChanged || cmtChanged) updateCounts();
      updateConn();
      if (S.detailId) syncDetailAfterPull();
      return true;
    } catch (e) {
      const msg = String((e && e.message) || '');
      if (/^HTTP_/.test(msg)) S.dbError = true; else S.online = false;
      updateConn();
      return false;
    } finally {
      S.pullBusy = false;
    }
  }

  /* ================= 보내기 ================= */
  async function flushMessage(m) {
    if (!m || m.id || !S.cryptoKey) return;
    if (S.busy.has(m.localId)) return;
    if (!navigator.onLine) { updateMsg(m.localId, { status: 'offline' }); render(); return; }
    S.busy.add(m.localId);
    updateMsg(m.localId, { status: 'sending' });
    render();
    try {
      let filePath = m.filePath || null;
      let fileSize = m.fileSize || 0;
      if (m.kind === 'image' || m.kind === 'file') {
        if (!filePath) {
          const blob = await idbGet(m.localId);
          if (!blob) throw new Error('MISSING_BLOB');
          const buf = new Uint8Array(await blob.arrayBuffer());
          const encBytes = await encryptBytes(buf, S.cryptoKey);
          filePath = S.roomHash + '/' + m.localId + '.enc';
          const up = await storagePut(filePath, new Blob([encBytes], { type: 'application/octet-stream' }));
          if (!up.ok) throw new Error('STORAGE_' + up.status);
          fileSize = encBytes.length;
          updateMsg(m.localId, { filePath: filePath, fileSize: fileSize });
        }
      }
      const pobj = { v: 1, cid: m.localId, type: m.kind, text: m.text || '', ts: m.ts, to: m.to || '똑띠' };
      if (Array.isArray(m.tos) && m.tos.length > 1) pobj.tos = m.tos;   // v2.5.2: 복수 담당 지시는 담당 전체를 함께 적는다
      if (m.itemId || m.itemTitle) { pobj.itemId = m.itemId || ''; pobj.itemTitle = m.itemTitle || ''; }
      if (m.kind !== 'text') { pobj.name = m.name; pobj.mime = m.mime; pobj.size = m.size; }
      const payload = await encryptJson(pobj, S.cryptoKey);
      const row = { room_hash: S.roomHash, kind: m.kind, payload: payload, file_size: fileSize || 0 };
      if (filePath) row.file_path = filePath;
      const saved = await insertRow(row);
      S.busy.delete(m.localId);
      updateMsg(m.localId, {
        id: saved && saved.id ? saved.id : null,
        createdAt: (saved && saved.created_at) || new Date().toISOString(),
        status: 'saved'
      });
      draftSettleSent(m);   // v2.3.1: 전송 성공 시에만 해당 초안 삭제
      if (m.kind !== 'text') {
        // 로컬 미리보기 URL을 서버 경로 키로 옮겨 다시 받지 않게 함
        if (m.kind === 'image' && filePath) {
          const localUrl = S.blobUrls.get('local:' + m.localId);
          if (localUrl) {
            S.blobUrls.delete('local:' + m.localId);
            if (!S.blobUrls.has('path:' + filePath)) S.blobUrls.set('path:' + filePath, localUrl);
            else { try { URL.revokeObjectURL(localUrl); } catch (e) {} }
          }
        }
        idbDel(m.localId);
      }
      persist();
      render();
      updateConn();
    } catch (e) {
      S.busy.delete(m.localId);
      const msg = String((e && e.message) || '');
      const offline = !navigator.onLine || /Failed to fetch|NetworkError|Load failed|fetch/i.test(msg);
      updateMsg(m.localId, { status: offline ? 'offline' : 'failed' });
      render();
      updateConn();
      if (!offline) toast('저장하지 못했어요. 말풍선의 ‘다시 시도’를 눌러 주세요.', 3200);
    }
  }

  function retryPending() {
    if (!navigator.onLine) return;
    const list = S.messages.filter(function (m) { return !m.id && m.status === 'offline'; });
    list.forEach(function (m) { flushMessage(m); });
    if (S.queues) OWNERS.forEach(function (o) {
      const st = S.queues[o];
      if (st && st.ready && (st.dirty || st.pushedVer !== st.ver)) pushQueue(o);
    });
  }

  function sendTextMessage(text, to, ctx) {
    const m = {
      localId: uuid(), id: null, kind: 'text', text: text,
      to: to, tos: normTos(ctx && ctx.tos), itemId: (ctx && ctx.itemId) || '', itemTitle: (ctx && ctx.itemTitle) || '',
      draftTarget: (ctx && ctx.draftTarget) || '', draftRaw: (ctx && ctx.draftRaw) || '',
      name: '', mime: '', size: 0,
      ts: Date.now(), createdAt: null, filePath: null, fileSize: 0,
      status: navigator.onLine ? 'sending' : 'offline'
    };
    S.messages.push(m);
    persist();
    render();
    scrollToBottom();
    updateConn();
    flushMessage(m);
    return m;
  }

  async function sendFileMessage(file, text, to, ctx) {
    if (file.size > CFG.maxFile) {
      toast('“' + file.name + '”은(는) 50MB를 넘어 첨부할 수 없어요.', 3200);
      return;
    }
    const isImage = /^image\//i.test(file.type || '');
    const m = {
      localId: uuid(), id: null, kind: isImage ? 'image' : 'file', text: text || '',
      to: to, tos: normTos(ctx && ctx.tos), itemId: (ctx && ctx.itemId) || '', itemTitle: (ctx && ctx.itemTitle) || '',
      draftTarget: (ctx && ctx.draftTarget) || '', draftRaw: (ctx && ctx.draftRaw) || '',
      name: file.name || (isImage ? '사진' : '파일'),
      mime: file.type || 'application/octet-stream',
      size: file.size || 0,
      ts: Date.now(), createdAt: null, filePath: null, fileSize: 0,
      status: navigator.onLine ? 'sending' : 'offline'
    };
    try {
      await idbPut(m.localId, file);
    } catch (e) { toast('첨부를 준비하지 못했어요.', 2800); return; }
    if (isImage) {
      const url = URL.createObjectURL(file);
      S.blobUrls.set('local:' + m.localId, url);
    }
    S.messages.push(m);
    persist();
    render();
    scrollToBottom();
    updateConn();
    flushMessage(m);
    return m;
  }

  function send() {
    if (!S.cryptoKey) return;
    const input = $('input');
    const rawText = input.value;
    const text = cleanText(rawText);
    const files = S.pendingFiles.slice();
    if (!text && !files.length) return;
    input.value = '';
    autosize(input);
    const to = OWNERS.indexOf(S.to) >= 0 ? S.to : '똑띠';
    const ctx = S.itemCtx
      ? { itemId: S.itemCtx.id, itemTitle: S.itemCtx.title, draftTarget: 'chat', draftRaw: rawText }
      : { itemId: '', itemTitle: '', draftTarget: 'chat', draftRaw: rawText };
    // v2.3.1: 초안은 여기서 지우지 않는다 — flushMessage 저장 성공 때만 정리(draftSettleSent).
    if (files.length) {
      S.pendingFiles = [];
      renderAttachStrip();
      files.forEach(function (pf, i) {
        sendFileMessage(pf.file, i === 0 ? text : '', to, i === 0 ? ctx : { itemId: '', itemTitle: '' });
      });
    } else {
      sendTextMessage(text, to, ctx);
    }
    if (S.itemCtx) { S.itemCtx = null; renderCtxBar(); }
    updateSendBtn();
  }

  /* ================= 삭제 ================= */
  function askDelete(m) {
    S.confirmTarget = m;
    $('confirmMsg').textContent = (m.kind !== 'text')
      ? '이 말풍선과 저장된 첨부 파일을 삭제할까요? 되돌릴 수 없어요.'
      : '이 말풍선을 삭제할까요? 되돌릴 수 없어요.';
    openModalUI('confirmModal');
  }
  async function deleteMessage(m) {
    if (m.id) {
      if (!navigator.onLine) { toast('오프라인에서는 삭제할 수 없어요. 연결되면 다시 시도해 주세요.', 3000); return false; }
      try {
        await deleteRow(m.id);
        if (m.filePath) {
          const d = await storageDel(m.filePath);
          if (!d.ok && d.status !== 404) toast('말풍선은 지웠지만 첨부 파일 정리에 실패했어요.', 3000);
        }
      } catch (e) {
        console.error(e);
        toast('삭제하지 못했어요. 연결을 확인하고 다시 시도해 주세요.', 3000);
        return false;
      }
    } else {
      await idbDel(m.localId);
      // v2.3.1: 전송 전 대기 말풍선을 지우면 그 말풍선에 묶여 있던 초안도 함께 정리
      if (m.draftTarget && m.draftRaw) {
        if (m.draftTarget === 'chat' && draftGetChat() === m.draftRaw) draftSetChat('');
        else if (m.draftTarget.indexOf('item:') === 0 && draftGetItem(m.draftTarget.slice(5)) === m.draftRaw) draftSetItem(m.draftTarget.slice(5), '');
        else if (m.draftTarget.indexOf('inline:') === 0 && draftGetInline(m.draftTarget.slice(7)) === m.draftRaw) draftSetInline(m.draftTarget.slice(7), '');
      }
    }
    const keys = ['local:' + m.localId];
    if (m.filePath) keys.push('path:' + m.filePath);
    keys.forEach(function (k) {
      const u = S.blobUrls.get(k);
      if (u) { try { URL.revokeObjectURL(u); } catch (e) {} S.blobUrls.delete(k); }
    });
    S.messages = S.messages.filter(function (x) { return x.localId !== m.localId; });
    persist();
    render();
    updateConn();
    toast('삭제했어요', 1600);
    return true;
  }

  /* ================= 복사 ================= */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.top = '0'; ta.style.left = '0';
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function showCopyModal(text) {
    $('copyArea').value = text;
    openModalUI('copyModal');
    setTimeout(function () { try { $('copyArea').focus(); $('copyArea').select(); } catch (e) {} }, 60);
  }
  function buildAllText() {
    const msgs = S.messages.slice().sort(function (a, b) { return msgTime(a) - msgTime(b); });
    const head = '[靑林밀린업무방 · 지시 채팅] ' + full(Date.now()) + ' (' + msgs.length + '건)';
    const blocks = msgs.map(function (m) {
      let body;
      if (m.kind === 'text') {
        body = m.text.replace(/\n/g, '\n  ');
      } else {
        body = (m.kind === 'image' ? '[사진] ' : '[파일] ') + m.name + (m.size ? ' (' + fmtSize(m.size) + ')' : '') +
          (m.text ? '\n  ' + m.text.replace(/\n/g, '\n  ') : '');
      }
      const target = '→ ' + (m.to || '똑띠') + (m.itemTitle ? ' · ' + m.itemTitle : '');
      return '[' + full(msgTime(m)) + ' ' + target + '] ' + body;
    });
    return head + '\n\n' + blocks.join('\n\n');
  }
  async function copyAll() {
    if (!S.messages.length) { toast('복사할 말풍선이 없어요.', 1800); return; }
    const text = buildAllText();
    const ok = await copyText(text);
    if (ok) toast('전체 복사했어요 (' + S.messages.length + '건)', 1800);
    else showCopyModal(text);
  }
  async function copyOne(m) {
    let text;
    if (m.kind === 'text') text = m.text;
    else text = (m.kind === 'image' ? '[사진] ' : '[파일] ') + m.name + (m.text ? '\n' + m.text : '');
    const ok = await copyText(text);
    if (ok) toast('복사했어요', 1500); else showCopyModal(text);
  }

  /* ================= 이미지·파일 ================= */
  function blobKeyOf(m) { return m.filePath ? 'path:' + m.filePath : 'local:' + m.localId; }

  function queueImage(m, imgEl, phEl) {
    const key = blobKeyOf(m);
    const cached = S.blobUrls.get(key);
    if (cached) { imgEl.src = cached; imgEl.hidden = false; if (phEl) phEl.remove(); return; }
    if (!m.filePath) { if (phEl) phEl.textContent = '사진을 불러올 수 없어요'; return; }
    S.imgQueue.push({ m: m, key: key, imgEl: imgEl, phEl: phEl });
    runImageQueue();
  }
  async function runImageQueue() {
    if (S.imgBusy) return;
    S.imgBusy = true;
    while (S.imgQueue.length) {
      const job = S.imgQueue.shift();
      try {
        let url = S.blobUrls.get(job.key);
        if (!url) {
          const res = await storageGet(job.m.filePath);
          if (!res.ok) throw new Error('storage ' + res.status);
          const bytes = await decryptBytes(new Uint8Array(await res.arrayBuffer()), S.cryptoKey);
          url = URL.createObjectURL(new Blob([bytes], { type: job.m.mime || 'image/jpeg' }));
          S.blobUrls.set(job.key, url);
        }
        if (job.imgEl.isConnected) { job.imgEl.src = url; job.imgEl.hidden = false; }
        if (job.phEl && job.phEl.isConnected) job.phEl.remove();
      } catch (e) {
        if (job.phEl && job.phEl.isConnected) job.phEl.textContent = '사진을 불러올 수 없어요';
      }
    }
    S.imgBusy = false;
  }
  async function getImageUrl(m) {
    const key = blobKeyOf(m);
    const cached = S.blobUrls.get(key);
    if (cached) return cached;
    if (!m.filePath) return null;
    const res = await storageGet(m.filePath);
    if (!res.ok) throw new Error('storage ' + res.status);
    const bytes = await decryptBytes(new Uint8Array(await res.arrayBuffer()), S.cryptoKey);
    const url = URL.createObjectURL(new Blob([bytes], { type: m.mime || 'image/jpeg' }));
    S.blobUrls.set(key, url);
    return url;
  }
  async function openLightboxFor(m) {
    try {
      const url = await getImageUrl(m);
      if (!url) { toast('사진을 열 수 없어요.', 2000); return; }
      showLightbox(url, m.name || '사진.jpg', '');
    } catch (e) { toast('사진을 열 수 없어요.', 2000); }
  }
  async function downloadMsg(m, btn) {
    const old = btn.textContent;
    btn.textContent = '여는 중…'; btn.disabled = true;
    try {
      let blob;
      if (m.filePath) {
        const cached = S.blobUrls.get(blobKeyOf(m));
        if (cached) {
          blob = await (await fetch(cached)).blob();
        } else {
          const res = await storageGet(m.filePath);
          if (!res.ok) throw new Error('storage ' + res.status);
          const bytes = await decryptBytes(new Uint8Array(await res.arrayBuffer()), S.cryptoKey);
          blob = new Blob([bytes], { type: m.mime || 'application/octet-stream' });
        }
      } else {
        const b = await idbGet(m.localId);
        if (!b) throw new Error('missing');
        blob = b;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = m.name || 'file';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      btn.textContent = '저장됨 ✓';
      setTimeout(function () { if (btn.isConnected) btn.textContent = old; }, 1500);
    } catch (e) {
      console.error(e);
      toast('파일을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.', 2600);
      btn.textContent = old;
    } finally { btn.disabled = false; }
  }

  /* ================= 그리기 — 확인 대기 ================= */
  function updateCounts() {
    const c = { all: S.items.length, '똑띠': 0, '단디': 0, '야무': 0 };
    S.items.forEach(function (it) { ownersOf(it).forEach(function (o) { if (c[o] != null) c[o]++; }); });
    $('cntAll').textContent = c.all;
    $('cntTtokti').textContent = c['똑띠'];
    $('cntDandi').textContent = c['단디'];
    $('cntYamu').textContent = c['야무'];
    $('tabQueueN').textContent = c.all;
    document.querySelectorAll('#ownerChips .chip').forEach(function (b) {
      const on = b.dataset.filter === S.filter;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // v2.5.2: 확인 상태 건수 — 지금 고른 담당 필터 안에서 센다(칩을 눌렀을 때 보일 건수와 같게)
    const sc = { all: 0, unread: 0, recheck: 0, hold: 0 };
    S.items.forEach(function (it) {
      if (!ownerMatches(it, S.filter)) return;
      sc.all++;
      const st = reviewStateOf(it);
      if (sc[st] != null) sc[st]++;
    });
    if ($('cntStateAll')) $('cntStateAll').textContent = sc.all;
    if ($('cntStateUnread')) $('cntStateUnread').textContent = sc.unread;
    if ($('cntStateRecheck')) $('cntStateRecheck').textContent = sc.recheck;
    if ($('cntStateHold')) $('cntStateHold').textContent = sc.hold;
    document.querySelectorAll('#stateChips .chip').forEach(function (b) {
      const on = b.dataset.sfilter === S.stateFilter;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateConn();
  }

  function buildQueueEmpty() {
    const wrap = document.createElement('div');
    wrap.className = 'q-empty';
    const img = document.createElement('img');
    img.src = '/secretary-inbox/icons/icon-192.png?v=2.5.0';
    img.alt = '';
    img.width = 64; img.height = 64;
    const t = document.createElement('p');
    t.className = 'q-empty-title';
    t.textContent = (S.filter === 'all' && S.stateFilter === 'all') ? '밀린 업무가 없어요'
      : (S.filter === 'all' ? ('‘' + ((RSTATE_META[S.stateFilter] || {}).label || '') + '’ 상태의 확인 대기가 없어요')
        : (S.stateFilter === 'all' ? S.filter + '에게 맡긴 확인 대기가 없어요' : S.filter + ' · ' + (((RSTATE_META[S.stateFilter] || {}).label) || '') + ' 확인 대기가 없어요'));
    const s = document.createElement('p');
    s.className = 'q-empty-sub';
    s.textContent = '오른쪽 아래 ‘항목 추가’로 직접 더하거나, 지시 채팅에서 새로 남겨 보세요.';
    wrap.appendChild(img); wrap.appendChild(t); wrap.appendChild(s);
    return wrap;
  }

  const CB_ICON = {
    body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V6a1.5 1.5 0 0 1 1-1.5z"/><path d="M9 11h6M9 14.5h6M9 18h4"/></svg>',
    html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 8L4.5 12l4 4"/><path d="M15.5 8l4 4-4 4"/><path d="M13.2 5.5l-2.4 13"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V6a1.5 1.5 0 0 1 1-1.5z"/><path d="M9 16l2-3 2 2 2-4"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 15.5l-4.6-4.3L7 19"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.5l-8 8a5 5 0 0 1-7-7l8-8a3.3 3.3 0 0 1 4.7 4.7l-7.7 7.7a1.7 1.7 0 0 1-2.4-2.4l6.9-6.9"/></svg>',
    cmt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.6a8.4 8.4 0 0 1-12.3 7.4L3 20.6l1.7-5.4A8.4 8.4 0 1 1 21 11.6z"/></svg>'
  };
  function commentsOf(itemId) {
    return S.messages.filter(function (m) { return m.itemId === itemId; });
  }
  function contentBadges(it) {
    const out = [];
    if (it.body_md) out.push({ k: 'body', cls: 'b-body', label: '본문 있음' });
    const atts = it.attachments || [];
    const htmls = atts.filter(function (a) { return a.preview_type === 'html'; });
    const pdfs = atts.filter(function (a) { return a.preview_type === 'pdf'; });
    const imgs = atts.filter(function (a) { return a.preview_type === 'image'; });
    const files = atts.filter(function (a) { return a.preview_type === 'file'; });
    if (htmls.length) out.push({ k: 'html', cls: 'b-html', label: htmls.length > 1 ? 'HTML 미리보기 ' + htmls.length : 'HTML 미리보기' });
    if (pdfs.length) out.push({ k: 'pdf', cls: 'b-pdf', label: pdfs.length > 1 ? 'PDF ' + pdfs.length : 'PDF' });
    if (imgs.length) out.push({ k: 'img', cls: 'b-img', label: '이미지 ' + imgs.length + '장' });
    if (files.length) out.push({ k: 'file', cls: 'b-file', label: '파일 ' + files.length });
    const cm = commentsOf(it.id).length;
    if (cm) out.push({ k: 'cmt', cls: 'b-cmt', label: '코멘트 ' + cm });
    return out;
  }

  function buildCard(it) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.id = it.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', it.title + ' — 상세 보기');

    const top = document.createElement('div');
    top.className = 'card-top';
    top.appendChild(makeStateBadge(it));                      // v2.5.2: 확인 상태 배지(제목 위)
    top.appendChild(buildAssigneeSwitch(ownersOf(it)));     // v2.5.2: 담당 복수 토글 칩

    if (it.link) {
      const a = document.createElement('a');
      a.className = 'card-link';
      a.href = it.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      let label = it.linkLabel;
      if (!label) { try { label = new URL(it.link).hostname.replace(/^www\./, ''); } catch (e) { label = '링크'; } }
      const sp = document.createElement('span'); sp.className = 'cl-text'; sp.textContent = label;
      a.appendChild(sp);
      a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M9 7h8v8"/></svg>');
      top.appendChild(a);
    }
    card.appendChild(top);

    const h = document.createElement('h3');
    h.className = 'card-title';
    h.textContent = it.title;
    card.appendChild(h);

    if (it.memo) {
      const p = document.createElement('p');
      p.className = 'card-memo';
      p.textContent = it.memo;
      card.appendChild(p);
    }

    const cbs = contentBadges(it);
    if (cbs.length) {
      const row = document.createElement('div');
      row.className = 'cbadges';
      cbs.forEach(function (b) {
        const el = document.createElement('span');
        el.className = 'cbadge ' + b.cls;
        el.innerHTML = CB_ICON[b.k] || '';
        const t = document.createElement('span');
        t.textContent = b.label;
        el.appendChild(t);
        row.appendChild(el);
      });
      card.appendChild(row);
    }
    if (it.body_md || (it.attachments && it.attachments.length)) {
      const hint = document.createElement('p');
      hint.className = 'card-hint';
      hint.innerHTML = '<span>눌러서 내용 보기</span><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5.5l6.5 6.5L9 18.5"/></svg>';
      card.appendChild(hint);
    }

    const acts = document.createElement('div');
    acts.className = 'card-actions';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'cbtn go' + (S.inlineId === it.id ? ' on' : '');
    go.dataset.act = 'instruct';
    go.setAttribute('aria-expanded', S.inlineId === it.id ? 'true' : 'false');
    go.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.6a8.4 8.4 0 0 1-12.3 7.4L3 20.6l1.7-5.4A8.4 8.4 0 1 1 21 11.6z"/></svg><span>지시·자료 남기기</span>';
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'cbtn done';
    done.dataset.act = 'done';
    done.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>완료 · 삭제</span>';
    acts.appendChild(go); acts.appendChild(done);
    card.appendChild(acts);
    // v2.5.0: 이 카드에서 `지시·자료 남기기`를 누르면 카드 바로 아래로 인라인 입력창이 펼쳐진다
    if (S.inlineId === it.id) card.appendChild(buildInlineInstr(it));
    return card;
  }

  /* ================= v2.5.0: 카드 바로 아래 인라인 지시 입력창 ================= */
  // 카드의 `지시·자료 남기기`를 누르면 다른 탭(지시 채팅)으로 옮기지 않고,
  // 그 카드 안(버튼 아래)에 입력창이 펼쳐져 그 자리에서 입력·전송·상태 피드백까지 끝난다.
  // 보내는 페이로드(itemId·itemTitle·to·kind·text)는 상세 코멘트(detailSend)와 100% 동일하다.
  const II_ATTACH_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.4 11.1l-8.8 8.8a5.6 5.6 0 0 1-7.9-7.9l9-9a3.8 3.8 0 0 1 5.4 5.4l-8.9 8.9a2 2 0 0 1-2.8-2.8l8.1-8.1"/></svg>';
  const II_SEND_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19.2V5"/><path d="M6.2 10.8L12 5l5.8 5.8"/></svg>';

  function inlineDraftTarget(id) { return 'inline:' + id; }

  function clearInlinePending() {
    S.inlinePending.forEach(function (pf) { if (pf.url) { try { URL.revokeObjectURL(pf.url); } catch (e) {} } });
    S.inlinePending = [];
  }
  function resetInlineState() {
    clearInlinePending();
    S.inlineId = null;
  }
  function inlineStatusOf(id) {
    const lid = S.inlineLast[id];
    if (!lid) return null;
    const m = S.messages.find(function (x) { return x.localId === lid; });
    if (!m) return null;
    if (m.status === 'sending') return { text: '보내는 중…', cls: 'sending' };
    if (m.status === 'offline') return { text: '오프라인 · 연결되면 자동으로 보내요', cls: 'wait' };
    if (m.status === 'failed') return { text: '보내지 못했어요', cls: 'err', retry: true };
    if (isCollected(m, latestAck())) return { text: '✓ 수거됨', cls: 'ok' };
    return { text: '✓ 보냈어요 · 수거 대기 중', cls: 'ok' };
  }
  function refreshInlineStatus() {
    const el = $('iiStatus');
    if (!el) return;
    if (!S.inlineId) { el.hidden = true; el.textContent = ''; return; }
    const info = inlineStatusOf(S.inlineId);
    el.textContent = '';
    if (!info) { el.hidden = true; return; }
    el.hidden = false;
    el.className = 'ii-status ' + info.cls;
    const sp = document.createElement('span');
    sp.textContent = info.text;
    el.appendChild(sp);
    if (info.retry) {
      const r = document.createElement('button');
      r.type = 'button'; r.className = 'ii-retry';
      r.textContent = '다시 시도';
      r.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        const lid = S.inlineLast[S.inlineId];
        const m = lid && S.messages.find(function (x) { return x.localId === lid; });
        if (m) flushMessage(m);
      });
      el.appendChild(r);
    }
  }
  function updateInlineSend() {
    const input = $('iiInput'), btn = $('iiSend');
    if (!input || !btn) return;
    const has = (cleanText(input.value).length > 0) || S.inlinePending.length > 0;
    btn.disabled = !has;
  }
  function renderInlineAttachStrip() {
    const strip = $('iiAttach');
    if (!strip) return;
    strip.textContent = '';
    if (!S.inlinePending.length) { strip.hidden = true; return; }
    strip.hidden = false;
    S.inlinePending.forEach(function (pf) {
      const box = document.createElement('div');
      box.className = 'att';
      if (pf.url) {
        const img = document.createElement('img');
        img.className = 'att-thumb'; img.src = pf.url; img.alt = '';
        box.appendChild(img);
      } else {
        const ico = document.createElement('span');
        ico.className = 'att-ico'; ico.textContent = '📎'; ico.setAttribute('aria-hidden', 'true');
        box.appendChild(ico);
      }
      const nm = document.createElement('span');
      nm.className = 'att-name'; nm.textContent = pf.file.name;
      box.appendChild(nm);
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'att-rm'; rm.textContent = '✕';
      rm.setAttribute('aria-label', pf.file.name + ' 첨부 취소');
      rm.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (pf.url) { try { URL.revokeObjectURL(pf.url); } catch (e2) {} }
        S.inlinePending = S.inlinePending.filter(function (x) { return x.tmpId !== pf.tmpId; });
        renderInlineAttachStrip();
        updateInlineSend();
      });
      box.appendChild(rm);
      strip.appendChild(box);
    });
  }
  function addInlineFiles(id, fileList) {
    if (S.inlineId !== id) return;
    const files = Array.from(fileList || []);
    for (const f of files) {
      if (f.size > CFG.maxFile) { toast('“' + f.name + '”은(는) 50MB를 넘어 첨부할 수 없어요.', 3000); continue; }
      const isImage = /^image\//i.test(f.type || '');
      S.inlinePending.push({ tmpId: uuid(), file: f, url: isImage ? URL.createObjectURL(f) : null });
    }
    renderInlineAttachStrip();
    updateInlineSend();
  }
  function buildInlineInstr(it) {
    const box = document.createElement('div');
    box.className = 'inline-instr';
    box.id = 'inlineInstr';
    box.dataset.id = it.id;

    const head = document.createElement('div');
    head.className = 'ii-head';
    const to = document.createElement('span');
    to.className = 'ii-to';
    const toLab = document.createElement('span'); toLab.textContent = '받는 곳';
    const badgeRow = document.createElement('span');
    badgeRow.className = 'badge-row';
    renderOwnerBadges(badgeRow, ownersOf(it));
    to.appendChild(toLab); to.appendChild(badgeRow);
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'ii-close';
    x.textContent = '닫기';
    x.setAttribute('aria-label', '지시 입력창 닫기');
    head.appendChild(to); head.appendChild(x);

    const strip = document.createElement('div');
    strip.className = 'attach-strip ii-attach';
    strip.id = 'iiAttach';
    strip.hidden = true;

    const row = document.createElement('div');
    row.className = 'composer-row';
    const lab = document.createElement('label');
    lab.className = 'attach-btn';
    lab.setAttribute('for', 'iiFileInput');
    lab.setAttribute('role', 'button');
    lab.setAttribute('aria-label', '사진·파일 첨부');
    lab.setAttribute('title', '사진·파일 첨부');
    lab.innerHTML = II_ATTACH_SVG;
    const fi = document.createElement('input');
    fi.type = 'file'; fi.id = 'iiFileInput'; fi.multiple = true; fi.hidden = true;
    const ta = document.createElement('textarea');
    ta.id = 'iiInput'; ta.className = 'ii-input'; ta.rows = 1;
    ta.placeholder = '이 업무에 지시·자료 남기기…';
    ta.setAttribute('aria-label', '이 업무에 남길 지시');
    ta.setAttribute('enterkeyhint', 'enter');
    ta.setAttribute('autocomplete', 'off');
    ta.setAttribute('autocapitalize', 'off');
    ta.setAttribute('spellcheck', 'false');
    const raw = draftGetInline(it.id);
    ta.value = (raw && !draftPendingSame(inlineDraftTarget(it.id), raw)) ? raw : '';
    const sb = document.createElement('button');
    sb.type = 'button'; sb.className = 'send-btn ii-send'; sb.id = 'iiSend';
    sb.disabled = true;
    sb.setAttribute('aria-label', '지시 보내기');
    sb.innerHTML = II_SEND_SVG;
    row.appendChild(lab); row.appendChild(fi); row.appendChild(ta); row.appendChild(sb);

    const st = document.createElement('p');
    st.className = 'ii-status'; st.id = 'iiStatus'; st.hidden = true;
    st.setAttribute('role', 'status'); st.setAttribute('aria-live', 'polite');

    box.appendChild(head); box.appendChild(strip); box.appendChild(row); box.appendChild(st);

    ta.addEventListener('input', function () {
      detailAutosize(ta);
      updateInlineSend();
      if (ta.value) draftSetInline(it.id, ta.value);
      else if (!draftPendingSame(inlineDraftTarget(it.id), draftGetInline(it.id))) draftSetInline(it.id, '');
    });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        if (S.enter === 'send') { e.preventDefault(); inlineSend(it.id); }
      }
    });
    ta.addEventListener('paste', function (e) {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const files = [];
      for (const cit of items) {
        if (cit.kind === 'file') {
          const f = cit.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) { e.preventDefault(); addInlineFiles(it.id, files); }
    });
    sb.addEventListener('click', function (e) { e.preventDefault(); inlineSend(it.id); });
    fi.addEventListener('change', function (e) { addInlineFiles(it.id, e.target.files); e.target.value = ''; });
    x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeInlineInstruction(); });

    detailAutosize(ta);
    updateInlineSend();
    return box;
  }
  function openInlineInstruction(id) {
    const it = S.items.find(function (x) { return x.id === id; });
    if (!it) return;
    clearInlinePending();
    S.inlineId = id;
    renderQueue();
    navPush('inline');   // v2.5.1: 뒤로가기로 닫기(이미 다른 카드 인라인이 열려 있으면 그 층을 그대로 쓴다)
    const inp = $('iiInput');
    if (inp) {
      detailAutosize(inp);
      try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) {} }
      try { const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
    }
    const box = $('inlineInstr');
    if (box && box.scrollIntoView) {
      requestAnimationFrame(function () { try { box.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} });
    }
  }
  function closeInlineUI() {
    if (!S.inlineId) return;
    const inp = $('iiInput');
    if (inp) {
      const tgt = inlineDraftTarget(S.inlineId);
      if (inp.value) draftSetInline(S.inlineId, inp.value);
      else if (!draftPendingSame(tgt, draftGetInline(S.inlineId))) draftSetInline(S.inlineId, '');
    }
    resetInlineState();
    renderQueue();
  }
  function closeInlineInstruction() { navClose('inline'); }
  function toggleInlineInstruction(id) {
    if (S.inlineId === id) { closeInlineInstruction(); return; }
    openInlineInstruction(id);
  }
  function inlineSend(id) {
    if (!S.cryptoKey || S.inlineId !== id) return;
    const it = S.items.find(function (x) { return x.id === id; });
    if (!it) return;
    const input = $('iiInput');
    if (!input) return;
    const rawText = input.value;
    const text = cleanText(rawText);
    const files = S.inlinePending.slice();
    if (!text && !files.length) return;
    input.value = '';
    detailAutosize(input);
    const rcpt = recipientOf(it);
    const to = rcpt.to;
    const ctx = { itemId: it.id, itemTitle: it.title, tos: rcpt.tos, draftTarget: inlineDraftTarget(it.id), draftRaw: rawText };
    // v2.3.1 방식 그대로: 초안은 flushMessage 저장 성공 때만 정리(draftSettleSent)
    if (files.length) {
      clearInlinePending();
      renderInlineAttachStrip();
      files.forEach(function (pf, i) {
        const p = sendFileMessage(pf.file, i === 0 ? text : '', to, ctx);
        if (p && p.then) p.then(function (m) { if (m && S.inlineId === id) { S.inlineLast[id] = m.localId; refreshInlineStatus(); } });
      });
    } else {
      const m = sendTextMessage(text, to, ctx);
      if (m) S.inlineLast[id] = m.localId;
    }
    updateInlineSend();
    refreshInlineStatus();
    // 상태 줄(‘보내는 중… → ✓ 보냈어요’)이 생기면 그 줄까지 보이게 살짝 맞춰 준다
    const box = $('inlineInstr');
    if (box && box.scrollIntoView) requestAnimationFrame(function () { try { box.scrollIntoView({ block: 'nearest' }); } catch (e) {} });
  }

  function renderQueue() {
    const list = $('queueList');
    if (!list) return;
    const prevTop = list.scrollTop;              // v2.3: 목록을 다시 그려도 스크롤 위치 보존
    const items = S.items.filter(function (x) {
      return ownerMatches(x, S.filter) && (S.stateFilter === 'all' || reviewStateOf(x) === S.stateFilter);
    });
    if (S.inlineId && !items.some(function (x) { return x.id === S.inlineId; })) navClose('inline');   // v2.5.1: 항목이 사라지면 인라인 층·history 도 함께 정리
    const qv = $('queueView');
    if (qv) qv.classList.toggle('inline-open', !!S.inlineId);   // 인라인 열린 동안 FAB 숨김
    // v2.5.0: 인라인 입력창에 포커스가 있으면 다시 그린 뒤에도 그대로 이어서 입력할 수 있게 선택 범위를 기억
    const ae = document.activeElement;
    const focusInline = !!(ae && ae.id === 'iiInput' && S.inlineId);
    let selS = null, selE = null;
    if (focusInline) { try { selS = ae.selectionStart; selE = ae.selectionEnd; } catch (e) {} }
    list.textContent = '';
    if (!items.length) { list.appendChild(buildQueueEmpty()); list.scrollTop = prevTop; return; }
    items.forEach(function (it) { list.appendChild(buildCard(it)); });
    const foot = document.createElement('p');
    foot.className = 'q-foot';
    foot.textContent = '靑林컴퍼니 · 임시저장소 · AES-GCM-256 종단간 암호화';
    list.appendChild(foot);
    list.scrollTop = prevTop;
    if (focusInline && S.inlineId) {
      const inp = $('iiInput');
      if (inp) {
        try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) {} }
        if (selS != null) { try { inp.setSelectionRange(selS, selE); } catch (e) {} }
      }
    }
    if (S.inlineId) {
      const ii = $('iiInput');
      if (ii) detailAutosize(ii);
      updateInlineSend();
      if (S.inlinePending.length) renderInlineAttachStrip();
    }
    refreshInlineStatus();
  }

  /* ================= 그리기 — 지시 채팅 ================= */
  function statusInfo(m, ack) {
    if (m.status === 'saved') {
      if (isCollected(m, ack)) return { text: '✓ 수거됨', cls: 'ok' };
      return { text: '대기 중', cls: 'wait' };
    }
    if (m.status === 'sending') return { text: '전송 중…', cls: 'sending' };
    if (m.status === 'offline') return { text: '오프라인 대기', cls: 'offline' };
    if (m.status === 'failed') return { text: '저장 실패', cls: 'fail' };
    return { text: '', cls: '' };
  }

  function buildEmpty() {
    const wrap = document.createElement('div');
    wrap.className = 'empty';
    wrap.innerHTML =
      '<span class="brand-ico brand-ico-lg" aria-hidden="true">' +
      '<img src="/secretary-inbox/icons/icon-192.png?v=2.5.0" alt="" width="96" height="96"/>' +
      '</span>' +
      '<p class="e-title">비서단에게 남길 지시를<br>여기에 적어 두세요.</p>' +
      '<p class="e-sub">보내는 즉시 암호화되어 저장되고, 똑띠가 확인해 전달합니다.</p>';
    return wrap;
  }

  function buildMsgEl(m, ack) {
    const el = document.createElement('div');
    el.className = 'msg';
    el.dataset.id = m.localId;

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    // 머리말: 받는 비서 + 연결된 확인 대기 항목
    const head = document.createElement('div');
    head.className = 'bhead';
    const to = OWNERS.indexOf(m.to) >= 0 ? m.to : '똑띠';
    const tos = (Array.isArray(m.tos) && m.tos.length > 1) ? m.tos : [to];   // v2.5.2: 복수 담당이면 모두 표시
    const tb = document.createElement('span');
    tb.className = 'to-badge to-' + OWNER_CLS[to];
    const bd = document.createElement('i'); bd.className = 'bd';
    tb.appendChild(bd);
    tb.appendChild(document.createTextNode('→ ' + tos.join(' · ')));
    head.appendChild(tb);
    if (m.itemTitle) {
      const tag = document.createElement('span');
      tag.className = 'item-tag';
      tag.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5l2.2 2.2L10 5"/><path d="M4 15.5l2.2 2.2L10 14"/><path d="M13 7h7"/><path d="M13 16h7"/></svg>';
      const sp = document.createElement('span');
      sp.textContent = m.itemTitle;
      tag.appendChild(sp);
      head.appendChild(tag);
    }
    bubble.appendChild(head);

    if (m.kind === 'image') {
      bubble.classList.add('media');
      if (m.text) bubble.classList.add('has-text');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'img-btn'; btn.dataset.act = 'open';
      btn.setAttribute('aria-label', '사진 크게 보기');
      const img = document.createElement('img');
      img.alt = m.name || '첨부한 사진';
      img.hidden = true;
      img.decoding = 'async';
      const ph = document.createElement('div');
      ph.className = 'img-ph';
      ph.textContent = '사진 불러오는 중…';
      btn.appendChild(img); btn.appendChild(ph);
      bubble.appendChild(btn);
      queueImage(m, img, ph);
    } else if (m.kind === 'file') {
      bubble.classList.add('media');
      if (m.text) bubble.classList.add('has-text');
      const chip = document.createElement('div');
      chip.className = 'file-chip';
      const ico = document.createElement('span'); ico.className = 'file-ico'; ico.textContent = '📎'; ico.setAttribute('aria-hidden', 'true');
      const meta = document.createElement('div'); meta.className = 'file-meta';
      const nm = document.createElement('span'); nm.className = 'file-name'; nm.textContent = m.name || '파일';
      const sz = document.createElement('span'); sz.className = 'file-size'; sz.textContent = fmtSize(m.size);
      meta.appendChild(nm); meta.appendChild(sz);
      const dl = document.createElement('button');
      dl.type = 'button'; dl.className = 'file-dl'; dl.dataset.act = 'download'; dl.textContent = '받기';
      chip.appendChild(ico); chip.appendChild(meta); chip.appendChild(dl);
      bubble.appendChild(chip);
    }

    if (m.text) {
      const p = document.createElement('p');
      p.className = 'text';
      p.textContent = m.text;
      bubble.appendChild(p);
    }
    el.appendChild(bubble);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const tm = document.createElement('span');
    tm.className = 'time';
    tm.textContent = fmtTime(msgTime(m));
    meta.appendChild(tm);

    const st = statusInfo(m, ack);
    if (st.text) {
      const s = document.createElement('span');
      s.className = 'st ' + st.cls;
      s.textContent = st.text;
      meta.appendChild(s);
    }
    if (!m.id && m.status === 'failed') {
      const rt = document.createElement('button');
      rt.type = 'button'; rt.className = 'act retry'; rt.dataset.act = 'retry'; rt.textContent = '다시 시도';
      meta.appendChild(rt);
    }
    const cp = document.createElement('button');
    cp.type = 'button'; cp.className = 'act'; cp.dataset.act = 'copy'; cp.textContent = '복사';
    cp.setAttribute('aria-label', '이 말풍선 복사');
    meta.appendChild(cp);

    const del = document.createElement('button');
    del.type = 'button'; del.className = 'act del'; del.dataset.act = 'delete'; del.textContent = '삭제';
    del.setAttribute('aria-label', '이 말풍선 삭제');
    meta.appendChild(del);

    el.appendChild(meta);
    return el;
  }

  function render() {
    const inner = $('chatInner');
    if (!inner) return;
    const ack = latestAck();
    inner.textContent = '';
    const msgs = S.messages.slice().sort(function (a, b) { return msgTime(a) - msgTime(b); });
    if (!msgs.length) {
      inner.appendChild(buildEmpty());
      if (S.detailId) syncDetailThread();
      refreshInlineStatus();
      return;
    }
    let lastDay = '';
    let dividerDone = false;
    msgs.forEach(function (m, i) {
      const t = msgTime(m);
      const day = ymd(t);
      if (day !== lastDay) {
        lastDay = day;
        const sep = document.createElement('div');
        sep.className = 'day-sep';
        sep.textContent = dayLabel(t);
        inner.appendChild(sep);
      }
      inner.appendChild(buildMsgEl(m, ack));
      if (ack && !dividerDone && isCollected(m, ack)) {
        const next = msgs[i + 1];
        if (!next || !isCollected(next, ack)) {
          dividerDone = true;
          const d = document.createElement('div');
          d.className = 'ack-sep';
          d.textContent = '✓ ' + (ack.by || '똑띠') + '가 ' + fmtTime(ack.upto) + '까지 수거했어요';
          inner.appendChild(d);
        }
      }
    });
    if (S.detailId) syncDetailThread();
    refreshInlineStatus();   // v2.5.0: 인라인 지시 상태(보내는 중 → ✓ 보냈어요) 갱신
  }

  function renderCtxBar() {
    document.querySelectorAll('#rcptPills .rcpt').forEach(function (b) {
      const on = b.dataset.to === S.to;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    const chip = $('itemChip');
    if (S.itemCtx) {
      $('itemChipTitle').textContent = S.itemCtx.title;
      chip.hidden = false;
    } else {
      $('itemChipTitle').textContent = '';
      chip.hidden = true;
    }
  }

  function updateConn() {
    const dot = $('connDot');
    const txt = $('connText');
    if (!dot || !txt) return;
    const n = S.items.length;
    if (!S.online) {
      dot.className = 'dot off';
      txt.textContent = '오프라인 · 연결되면 자동 동기화';
    } else if (S.dbError) {
      dot.className = 'dot err';
      txt.textContent = '저장소 연결 확인 필요';
    } else if (anyQueueDirty()) {
      dot.className = 'dot off';
      txt.textContent = '확인 대기 ' + n + '건 · 동기화 대기';
    } else {
      dot.className = 'dot';
      txt.textContent = '확인 대기 ' + n + '건 · 온라인';
    }
  }

  function scrollToBottom() {
    const chat = $('chat');
    if (!chat) return;
    requestAnimationFrame(function () { chat.scrollTop = chat.scrollHeight; });
  }

  /* ================= 항목 상세 보기 · 마크다운 · 첨부 · 항목 코멘트 ================= */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function mdInline(text) {
    let s = escHtml(text);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (m, label, url) {
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, function (m, pre, url) {
      return pre + '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + '</a>';
    });
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    return s;
  }
  function renderMarkdown(src) {
    const lines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n');
    let html = '';
    let i = 0;
    const blank = function (l) { return !l || !l.trim(); };
    const isSep = function (l) { return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l); };
    const splitRow = function (l) {
      let t = l.trim();
      if (t.charAt(0) === '|') t = t.slice(1);
      if (t.charAt(t.length - 1) === '|') t = t.slice(0, -1);
      return t.split('|').map(function (c) { return c.trim(); });
    };
    const blockStart = function (l) {
      return /^(#{1,6})\s+/.test(l) || /^\s*```/.test(l) || /^\s*>/.test(l) || /^\s*([-*+]|\d+\.)\s+/.test(l) || /^\s*([-*_])\s*(\1\s*){2,}$/.test(l);
    };
    while (i < lines.length) {
      const line = lines[i];
      if (blank(line)) { i++; continue; }
      if (/^\s*```/.test(line)) {
        i++;
        const buf = [];
        while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        html += '<pre><code>' + escHtml(buf.join('\n')) + '</code></pre>';
        continue;
      }
      if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) { html += '<hr/>'; i++; continue; }
      const hm = line.match(/^(#{1,6})\s+(.*)$/);
      if (hm) {
        const lvl = Math.min(6, hm[1].length + 1);
        html += '<h' + lvl + '>' + mdInline(hm[2].replace(/\s+#+\s*$/, '')) + '</h' + lvl + '>';
        i++; continue;
      }
      if (/^\s*>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        html += '<blockquote>' + buf.map(function (b) { return '<p>' + mdInline(b) + '</p>'; }).join('') + '</blockquote>';
        continue;
      }
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && isSep(lines[i + 1])) {
        const heads = splitRow(line);
        const seps = splitRow(lines[i + 1]);
        const aligns = seps.map(function (c) {
          const l = c.charAt(0) === ':';
          const r = c.charAt(c.length - 1) === ':';
          return l && r ? 'center' : (r ? 'right' : 'left');
        });
        i += 2;
        const rows = [];
        while (i < lines.length && !blank(lines[i]) && lines[i].indexOf('|') >= 0 && !blockStart(lines[i])) rows.push(splitRow(lines[i++]));
        let t = '<div class="md-table-wrap"><table><thead><tr>';
        heads.forEach(function (h, k) { t += '<th style="text-align:' + (aligns[k] || 'left') + '">' + mdInline(h) + '</th>'; });
        t += '</tr></thead><tbody>';
        rows.forEach(function (r) {
          t += '<tr>';
          for (let k = 0; k < heads.length; k++) t += '<td style="text-align:' + (aligns[k] || 'left') + '">' + mdInline(r[k] || '') + '</td>';
          t += '</tr>';
        });
        t += '</tbody></table></div>';
        html += t; continue;
      }
      const lm = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
      if (lm) {
        const ordered = /\d+\./.test(lm[1]);
        const items = [];
        while (i < lines.length) {
          const m2 = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
          if (!m2) break;
          items.push('<li>' + mdInline(m2[2]) + '</li>');
          i++;
        }
        html += (ordered ? '<ol>' : '<ul>') + items.join('') + (ordered ? '</ol>' : '</ul>');
        continue;
      }
      const buf = [line];
      i++;
      while (i < lines.length && !blank(lines[i]) && !blockStart(lines[i]) &&
             !(lines[i].indexOf('|') >= 0 && i + 1 < lines.length && isSep(lines[i + 1]))) {
        buf.push(lines[i++]);
      }
      html += '<p>' + mdInline(buf.join('\n')).replace(/\n/g, '<br>') + '</p>';
    }
    return html;
  }

  function detailItem() {
    if (!S.detailId) return null;
    return S.items.find(function (x) { return x.id === S.detailId; }) || null;
  }
  function attKeyOf(att) { return att ? (String(att.id || '') + '|' + String(att.storage_path || '')) : ''; }
  function tabsKeyOf(tabs) {
    return tabs.map(function (t) { return t.key + ':' + t.label; }).join('|');
  }
  function detailItemSig(it) {
    return JSON.stringify([
      it.id, it.owner, it.owners || [], it.state || '', it.title, it.memo, it.link, it.linkLabel, it.addedAt,
      strHash(it.body_md || ''),
      (it.links || []).map(function (l) { return [l.url, l.label]; }),
      (it.attachments || []).map(function (a) {
        return [a.id, a.name, a.mime, a.size, a.storage_path, a.iv, a.preview_type];
      })
    ]);
  }
  function threadSigOf(itemId) {
    const ack = latestAck();
    const msgs = commentsOf(itemId).sort(function (a, b) { return msgTime(a) - msgTime(b); });
    let s = 'A' + (ack ? (ack.rowId + ':' + ack.upto) : '') + '|';
    for (const m of msgs) {
      s += [m.localId, m.id || '', m.kind, m.status, m.to, m.ts, m.createdAt || '',
            strHash(m.text), m.itemId || '', m.itemTitle || '', m.name || '', m.size || 0, m.fileSize || 0].join(',') + ';';
    }
    return s;
  }
  // v2.3: 같은 항목을 다시 열 때 상세 스크롤 위치·보던 탭을 되살린다(sessionStorage, 탭 세션 동안만).
  function detailPosReadAll() {
    try { return JSON.parse(sessionStorage.getItem(CFG.detailPosSS) || '{}') || {}; } catch (e) { return {}; }
  }
  function loadDetailPos(id) {
    const all = detailPosReadAll();
    const p = all && all[id];
    if (!p || typeof p !== 'object') return null;
    return { scrollTop: Math.max(0, Number(p.scrollTop) || 0), tab: typeof p.tab === 'string' ? p.tab : null };
  }
  function saveDetailPos(id, tab, scrollTop) {
    if (!id) return;
    try {
      const all = detailPosReadAll();
      all[id] = { scrollTop: Math.max(0, Number(scrollTop) || 0), tab: tab || null, ts: Date.now() };
      const ids = Object.keys(all);
      if (ids.length > 30) {
        ids.sort(function (a, b) { return (all[a].ts || 0) - (all[b].ts || 0); });
        for (let i = 0; i < ids.length - 30; i++) delete all[ids[i]];
      }
      sessionStorage.setItem(CFG.detailPosSS, JSON.stringify(all));
    } catch (e) { /* ignore */ }
  }
  function restoreDetailScrollSoon() {
    if (!S.detailRestore) return;
    const y = S.detailRestore.y;
    requestAnimationFrame(function () {
      const sc = $('detailScroll');
      if (sc && S.detailRestore) sc.scrollTop = y;
    });
    setTimeout(function () {
      const sc = $('detailScroll');
      if (sc && S.detailRestore) sc.scrollTop = y;
      S.detailRestore = null;
    }, 150);
  }
  function detailTabsFor(it) {
    const tabs = [];
    if (it.body_md) tabs.push({ key: 'body', label: '본문', ico: 'body' });
    (it.attachments || []).forEach(function (a) {
      if (a.preview_type === 'html') tabs.push({ key: 'att:' + a.id, label: 'HTML 미리보기', ico: 'html', att: a });
      else if (a.preview_type === 'pdf') tabs.push({ key: 'att:' + a.id, label: 'PDF', ico: 'pdf', att: a });
    });
    const imgs = (it.attachments || []).filter(function (a) { return a.preview_type === 'image'; });
    if (imgs.length) tabs.push({ key: 'images', label: '이미지 ' + imgs.length + '장', ico: 'img' });
    const files = (it.attachments || []).filter(function (a) { return a.preview_type === 'file'; });
    if (files.length) tabs.push({ key: 'files', label: '파일 ' + files.length, ico: 'file' });
    return tabs;
  }
  function hideAllPanes() {
    ['paneBody', 'paneHtml', 'panePdf', 'paneImages', 'paneFiles'].forEach(function (id) {
      const el = $(id); if (el) el.hidden = true;
    });
  }
  function clearDetailPending() {
    S.detailPending.forEach(function (pf) { if (pf.url) { try { URL.revokeObjectURL(pf.url); } catch (e) {} } });
    S.detailPending = [];
    renderDetailAttachStrip();
    updateDetailSend();
  }
  function openDetail(id) {
    const it = S.items.find(function (x) { return x.id === id; });
    if (!it) return;
    clearDetailPending();
    const pos = loadDetailPos(id);
    S.detailId = id;
    S.detailTab = null;
    S.detailAtt = null;
    S.detailSig = '';
    S.detailTabsKey = '';
    S.threadSig = '';
    S.threadRendered = '';
    S.htmlLoadedKey = '';
    S.preferDetailTab = pos ? pos.tab : null;
    S.detailScrollY = pos ? pos.scrollTop : 0;
    S.detailRestore = { y: S.detailScrollY };
    $('detailView').hidden = false;
    navPush('detail');   // v2.5.1: 뒤로가기 → 목록으로 복귀(앱 종료 방지)
    fillDetail(it, false);
    syncDetailThread(true);
    // v2.3.1: 이 항목에 저장해 둔 미전송 초안 복원(초안이 없으면 빈 값으로). 높이도 내용에 맞게 조정
    const dInput = $('dInput');
    if (dInput) {
      const raw = draftGetItem(id);
      dInput.value = (raw && !draftPendingSame('item:' + id, raw)) ? raw : '';
      detailAutosize(dInput);
    }
    updateDetailSend();
    const sc = $('detailScroll');
    if (sc) sc.scrollTop = S.detailScrollY;
    restoreDetailScrollSoon();
  }
  function closeDetailUI() {
    if (S.detailId) {
      const sc = $('detailScroll');
      saveDetailPos(S.detailId, S.detailTab, (S.detailScrollY != null ? S.detailScrollY : (sc ? sc.scrollTop : 0)));
    }
    S.detailId = null; S.detailTab = null; S.detailAtt = null;
    S.detailSig = ''; S.detailTabsKey = ''; S.threadSig = ''; S.threadRendered = '';
    S.htmlLoadedKey = ''; S.preferDetailTab = null; S.detailRestore = null;
    $('detailView').hidden = true;
    clearDetailPending();
    const f = $('htmlFrame'); if (f) replaceHtmlFrame(null);   // v2.5.2: srcdoc 제거 대신 새 빈 iframe 으로(히스토리 칸 안 쌓음)
    S.detailTabsList = [];
    renderQueue();   // 코멘트 배지 등 목록 카드를 최신 상태로
  }
  function closeDetail() { navClose('detail'); }   // v2.5.1: ← 목록·완료·pull 정리 모두 같은 경로
  function syncDetailAfterPull() {
    if (!S.detailId) return;
    const it = detailItem();
    if (!it) { closeDetail(); return; }
    // v2.3: 항목 내용이 실제로 바뀐 경우에만 부분 갱신.
    // 같은 항목·같은 HTML 첨부면 iframe srcdoc 을 건드리지 않는다 (selectDetailTab 내부에서 가드).
    const sig = detailItemSig(it);
    if (sig !== S.detailSig) fillDetail(it, true);
    syncDetailThread();
  }
  function fillDetail(it, keepTab) {
    $('detailTitle').textContent = it.title;
    renderOwnerBadges($('detailBadge'), ownersOf(it));
    setDetailStateBadge(it);
    $('detailAdded').textContent = full(it.addedAt) + ' 추가';
    const memo = $('detailMemo');
    memo.textContent = it.memo || '';
    memo.hidden = !it.memo;
    renderOwnerBadges($('detailToBadge'), ownersOf(it));
    applyDetailAsg(ownersOf(it));

    const lk = $('detailLinks');
    lk.textContent = '';
    const all = [];
    if (it.link) {
      let lab = it.linkLabel;
      if (!lab) { try { lab = new URL(it.link).hostname.replace(/^www\./, ''); } catch (e) { lab = '링크'; } }
      all.push({ url: it.link, label: lab });
    }
    (it.links || []).forEach(function (l) {
      if (!all.some(function (x) { return x.url === l.url; })) all.push(l);
    });
    all.forEach(function (l) {
      const a = document.createElement('a');
      a.className = 'dlink'; a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const sp = document.createElement('span'); sp.textContent = l.label || l.url;
      a.appendChild(sp);
      a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M9 7h8v8"/></svg>');
      lk.appendChild(a);
    });
    lk.hidden = !all.length;

    const tabs = detailTabsFor(it);
    S.detailTabsList = tabs;
    const nav = $('detailTabs');
    const tkey = tabsKeyOf(tabs);
    if (tkey !== S.detailTabsKey) {
      nav.textContent = '';
      tabs.forEach(function (t) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'dtab'; b.dataset.tab = t.key;
        b.setAttribute('role', 'tab');
        b.innerHTML = CB_ICON[t.ico] || '';
        const sp = document.createElement('span'); sp.textContent = t.label;
        b.appendChild(sp);
        nav.appendChild(b);
      });
      S.detailTabsKey = tkey;
    }
    nav.hidden = !tabs.length;
    let key = keepTab ? S.detailTab : null;
    const pref = S.preferDetailTab;
    if (pref && tabs.some(function (t) { return t.key === pref; })) key = pref;
    else if (pref) key = pref;   // v2.5.2: 첨부 id 가 바뀌었을 수 있다 — 아래에서 같은 첨부 탭으로 이어 간다
    S.preferDetailTab = null;
    // v2.5.2: 큐를 다시 올리면 첨부 id 가 바뀔 수 있다(collect.py 가 업로드마다 att-xxxx 재발급).
    // 보던 첨부 탭(att:<id>)이 사라졌으면 같은 파일(이름·미리보기 형식)의 새 탭으로 이어 본다 — 본문 탭으로 튕기지 않는다.
    if (key && key.indexOf('att:') === 0 && !tabs.some(function (t) { return t.key === key; })) {
      const prev = S.detailAtt;
      let match = null;
      if (prev) {
        match = tabs.find(function (t) { return t.att && t.att.name === prev.name && t.att.preview_type === prev.preview_type; }) ||
                tabs.find(function (t) { return t.att && t.att.preview_type === prev.preview_type; });
      }
      if (!match) match = tabs.find(function (t) { return !!(t.att && t.key.indexOf('att:') === 0); });
      if (match) key = match.key;
    }
    if (!key || !tabs.some(function (t) { return t.key === key; })) key = tabs.length ? tabs[0].key : null;
    if (key) selectDetailTab(key, { force: !!keepTab });
    else { S.detailTab = null; hideAllPanes(); }
    S.detailSig = detailItemSig(it);
  }
  async function getAttBlob(att) {
    const key = att.storage_path;
    const hit = S.attCache.get(key);
    if (hit && hit.url) return hit;
    const res = await storageGet(key);
    if (!res.ok) throw new Error('storage ' + res.status);
    const enc = new Uint8Array(await res.arrayBuffer());
    const bytes = await decryptBytes(enc, S.cryptoKey);
    const blob = new Blob([bytes], { type: att.mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const c = { url: url, blob: blob, bytes: bytes, mime: att.mime || '', text: null };
    S.attCache.set(key, c);
    return c;
  }
  function stripScriptsForPreview(html) {
    // 미리보기는 sandbox="" 로 스크립트를 막는다. 막힌 <script> 태그가 콘솔 오류를 내지 않도록
    // srcdoc에 넣기 전에 <script> 요소를 덜어낸다(스타일·구조는 그대로 보존).
    return String(html == null ? '' : html).replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  }
  // v2.5.2: HTML 미리보기 iframe 을 새 요소로 갈아 끼운다.
  // 같은 iframe 의 srcdoc 을 다시 쓰거나 지우면 브라우저의 '공동 세션 히스토리'에 iframe 칸이 쌓이고,
  // 그 뒤로가기는 iframe 안에서 먼저 먹혀 앱 화면은 그대로 → '뒤로가기 무반응'이 된다(Chromium 실측).
  // 새로 만든 iframe 의 첫 srcdoc 적재는 히스토리 칸을 만들지 않는다.
  function replaceHtmlFrame(srcdocHtml) {
    const old = $('htmlFrame');
    if (!old || !old.parentNode) return old;
    const f = document.createElement('iframe');
    f.id = 'htmlFrame';
    f.setAttribute('sandbox', '');
    f.setAttribute('title', old.getAttribute('title') || 'HTML 미리보기');
    f.setAttribute('referrerpolicy', 'no-referrer');
    if (srcdocHtml != null) f.srcdoc = srcdocHtml;
    old.parentNode.replaceChild(f, old);
    return f;
  }
  async function getAttText(att) {
    const c = await getAttBlob(att);
    if (c.text == null) c.text = dec.decode(c.bytes);
    return c.text;
  }
  function setDetailTabButtons(key) {
    document.querySelectorAll('#detailTabs .dtab').forEach(function (b) {
      const on = b.dataset.tab === key;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function detailPaneLoaded(key) {
    if (key === 'body') return !$('paneBody').hidden;
    if (key === 'images') return !$('paneImages').hidden;
    if (key === 'files') return !$('paneFiles').hidden;
    return false;
  }
  async function selectDetailTab(key, opts) {
    if (!S.detailId) return;
    const it = detailItem();
    if (!it) return;
    const tab = S.detailTabsList.find(function (t) { return t.key === key; });
    if (!tab) return;
    const force = !!(opts && opts.force);
    setDetailTabButtons(key);
    const frame = $('htmlFrame');
    // v2.3: 같은 탭을 다시 그리거나 이미 불러온 HTML 미리보기를 다시 만들지 않는다.
    // (srcdoc 재설정은 iframe 문서를 새로 만들어 읽던 위치를 맨 위로 되돌린다.)
    if (!force && S.detailTab === key) {
      if (detailPaneLoaded(key)) return;
      if (tab.att && tab.att.preview_type === 'html' && S.htmlLoadedKey === attKeyOf(tab.att) && frame.getAttribute('srcdoc') != null) {
        S.detailAtt = tab.att;
        hideAllPanes();
        $('paneHtml').hidden = false;
        return;
      }
      if (tab.att && tab.att.preview_type === 'pdf' && S.detailAtt && S.detailAtt.id === tab.att.id && !$('panePdf').hidden) return;
    }
    S.detailTab = key;
    hideAllPanes();
    const itemId = it.id;
    try {
      if (key === 'body') {
        $('paneBody').hidden = false;
        $('mdBody').innerHTML = renderMarkdown(it.body_md || '');
      } else if (key === 'images') {
        $('paneImages').hidden = false;
        renderGallery(it);
      } else if (key === 'files') {
        $('paneFiles').hidden = false;
        renderFileList(it);
      } else if (tab.att && tab.att.preview_type === 'html') {
        const att = tab.att;
        S.detailAtt = att;
        $('paneHtml').hidden = false;
        frame.setAttribute('title', att.name || 'HTML 미리보기');
        $('btnHtmlDl').disabled = true; $('btnHtmlOpen').disabled = true;
        if (S.htmlLoadedKey === attKeyOf(att) && frame.getAttribute('srcdoc') != null) {
          // 같은 첨부가 이미 이 iframe 에 들어 있다 — 그대로 둔다
          $('btnHtmlDl').disabled = false; $('btnHtmlOpen').disabled = false;
          restoreDetailScrollSoon();
          return;
        }
        S.htmlLoadedKey = '';
        const prevSrcdoc = frame.getAttribute('srcdoc');
        const text = await getAttText(att);
        if (S.detailId !== itemId || S.detailTab !== key) return;
        const html = stripScriptsForPreview(text);
        if (prevSrcdoc != null && prevSrcdoc === html) {
          // v2.5.2: 첨부가 재업로드돼 id·경로만 바뀌고 내용이 같으면 iframe 을 그대로 둔다(스크롤·읽던 위치 유지)
          S.htmlLoadedKey = attKeyOf(att);
          $('btnHtmlDl').disabled = false; $('btnHtmlOpen').disabled = false;
          restoreDetailScrollSoon();
          return;
        }
        // v2.5.2: srcdoc 를 직접 바꾸지 않고 새 iframe 으로 갈아 끼워 iframe 히스토리 칸이 쌓이지 않게 한다
        replaceHtmlFrame(html);
        S.htmlLoadedKey = attKeyOf(att);
        $('btnHtmlDl').disabled = false; $('btnHtmlOpen').disabled = false;
        restoreDetailScrollSoon();
      } else if (tab.att && tab.att.preview_type === 'pdf') {
        const att = tab.att;
        S.detailAtt = att;
        $('panePdf').hidden = false;
        $('pdfName').textContent = att.name || 'PDF';
        $('pdfSize').textContent = fmtSize(att.size) + ' · ' + (att.mime || 'application/pdf');
      }
    } catch (e) {
      console.error(e);
      toast('내용을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.', 2800);
    }
  }
  function renderGallery(it) {
    const g = $('gallery');
    g.textContent = '';
    const imgs = (it.attachments || []).filter(function (a) { return a.preview_type === 'image'; });
    imgs.forEach(function (att) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'gal-item'; btn.dataset.attId = att.id;
      btn.setAttribute('aria-label', (att.name || '이미지') + ' 크게 보기');
      const img = document.createElement('img'); img.alt = att.name || '이미지'; img.hidden = true; img.decoding = 'async';
      const ph = document.createElement('span'); ph.className = 'gal-ph'; ph.textContent = '불러오는 중…';
      btn.appendChild(img); btn.appendChild(ph);
      g.appendChild(btn);
      getAttBlob(att).then(function (c) {
        if (!btn.isConnected) return;
        img.src = c.url; img.hidden = false; ph.remove();
      }).catch(function () { if (ph.isConnected) ph.textContent = '불러오지 못했어요'; });
    });
  }
  async function openAttLightbox(att) {
    try {
      const c = await getAttBlob(att);
      showLightbox(c.url, att.name || 'photo.jpg', att.name || '');
    } catch (e) { toast('사진을 열 수 없어요.', 2000); }
  }
  function renderFileList(it) {
    const box = $('fileList');
    box.textContent = '';
    (it.attachments || []).filter(function (a) { return a.preview_type === 'file'; }).forEach(function (att) {
      const card = document.createElement('div'); card.className = 'att-file-card';
      const ico = document.createElement('span'); ico.className = 'att-file-ico b-file'; ico.textContent = '📎'; ico.setAttribute('aria-hidden', 'true');
      const meta = document.createElement('div'); meta.className = 'att-file-meta';
      const nm = document.createElement('strong'); nm.textContent = att.name;
      const sz = document.createElement('span'); sz.textContent = fmtSize(att.size);
      meta.appendChild(nm); meta.appendChild(sz);
      const dl = document.createElement('button'); dl.type = 'button'; dl.className = 'abtn'; dl.style.flex = 'none'; dl.textContent = '받기';
      dl.addEventListener('click', function () { saveAttFile(att, dl); });
      card.appendChild(ico); card.appendChild(meta); card.appendChild(dl);
      box.appendChild(card);
    });
  }
  async function openAttNewTab(att) {
    try {
      const c = await getAttBlob(att);
      const w = window.open(c.url, '_blank');
      if (!w) toast('새 창이 막혀 있어요. ‘다운로드’를 눌러 주세요.', 2600);
    } catch (e) { console.error(e); toast('파일을 열지 못했어요.', 2200); }
  }
  async function saveAttFile(att, btn) {
    const old = btn ? btn.textContent : '';
    try {
      if (btn) { btn.disabled = true; btn.textContent = '여는 중…'; }
      const c = await getAttBlob(att);
      const a = document.createElement('a');
      a.href = c.url; a.download = att.name || 'file';
      document.body.appendChild(a); a.click(); a.remove();
      toast('‘' + (att.name || '파일') + '’ 저장을 시작했어요', 1800);
      if (btn) { btn.textContent = '저장됨 ✓'; setTimeout(function () { if (btn.isConnected) { btn.textContent = old; btn.disabled = false; } }, 1400); }
    } catch (e) {
      console.error(e);
      toast('파일을 열지 못했어요.', 2200);
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  function syncDetailThread(force) {
    if (!S.detailId) return;
    const sig = threadSigOf(S.detailId);
    if (!force && sig === S.threadSig) return;
    S.threadSig = sig;
    renderDetailThread(!!force);
  }
  function updateMsgStatusEl(el, m, ack) {
    const meta = el.querySelector('.meta');
    if (!meta) return;
    const st = statusInfo(m, ack);
    let s = meta.querySelector('.st');
    if (st.text) {
      if (!s) {
        s = document.createElement('span');
        meta.insertBefore(s, meta.querySelector('.act') || null);
      }
      s.className = 'st ' + st.cls;
      s.textContent = st.text;
    } else if (s) s.remove();
    const oldRetry = meta.querySelector('.act.retry');
    const needRetry = (!m.id && m.status === 'failed');
    if (needRetry && !oldRetry) {
      const rt = document.createElement('button');
      rt.type = 'button'; rt.className = 'act retry'; rt.dataset.act = 'retry'; rt.textContent = '다시 시도';
      meta.insertBefore(rt, meta.querySelector('.act.del') || null);
    } else if (!needRetry && oldRetry) {
      oldRetry.remove();
    }
  }
  function renderDetailThread(force) {
    const list = $('threadList');
    if (!list) return;
    const cnt = $('threadCount');
    const id = S.detailId;
    if (!id) { list.textContent = ''; S.threadRendered = ''; if (cnt) cnt.textContent = ''; return; }
    const ack = latestAck();
    const msgs = commentsOf(id).sort(function (a, b) { return msgTime(a) - msgTime(b); });
    if (cnt) cnt.textContent = msgs.length ? msgs.length + '건' : '';
    const prevMsgs = list.querySelectorAll(':scope > .msg');
    const prevIds = Array.prototype.map.call(prevMsgs, function (el) { return el.dataset.id; });
    const wantIds = msgs.map(function (m) { return m.localId; });
    const prefixSame = prevIds.length <= wantIds.length && prevIds.every(function (lid, i) { return lid === wantIds[i]; });
    const canAppend = !force && S.threadRendered === id && prefixSame;
    if (canAppend) {
      if (!msgs.length) return;   // 이미 ‘코멘트 없음’ 안내 상태
      // v2.3: 이미 그려 둔 코멘트 말풍선은 그대로 두고, 상태 표시만 맞추고 새 코멘트만 이어 붙인다.
      const byId = {};
      Array.prototype.forEach.call(prevMsgs, function (el) { byId[el.dataset.id] = el; });
      if (prevIds.length === 0) {
        const e = list.querySelector('.thread-empty');
        if (e) e.remove();
      }
      let lastDay = list.dataset.lastDay || '';
      msgs.forEach(function (m, i) {
        if (i < prevIds.length) {
          const el = byId[m.localId];
          if (el) updateMsgStatusEl(el, m, ack);
          return;
        }
        const t = msgTime(m);
        const day = ymd(t);
        if (day !== lastDay) {
          lastDay = day;
          const sep = document.createElement('div'); sep.className = 'day-sep'; sep.textContent = dayLabel(t);
          list.appendChild(sep);
        }
        list.appendChild(buildMsgEl(m, ack));
      });
      list.dataset.lastDay = lastDay;
      return;
    }
    list.textContent = '';
    S.threadRendered = id;
    if (!msgs.length) {
      const e = document.createElement('p'); e.className = 'thread-empty';
      e.textContent = '아직 코멘트가 없어요. 아래에 이 항목에 대한 지시나 자료를 바로 남겨 보세요.';
      list.appendChild(e);
      list.dataset.lastDay = '';
      return;
    }
    let lastDay = '';
    msgs.forEach(function (m) {
      const t = msgTime(m);
      const day = ymd(t);
      if (day !== lastDay) {
        lastDay = day;
        const sep = document.createElement('div'); sep.className = 'day-sep'; sep.textContent = dayLabel(t);
        list.appendChild(sep);
      }
      list.appendChild(buildMsgEl(m, ack));
    });
    list.dataset.lastDay = lastDay;
  }
  function detailAutosize(el) {
    el.style.height = 'auto';
    if (!el.scrollHeight) return;   // 숨겨진 동안에는 높이를 계산할 수 없으니 건너뛴다
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }
  function updateDetailSend() {
    const input = $('dInput');
    if (!input) return;
    const has = (cleanText(input.value).length > 0) || S.detailPending.length > 0;
    $('dSend').disabled = !has;
  }
  function addDetailFiles(fileList) {
    const files = Array.from(fileList || []);
    for (const f of files) {
      if (f.size > CFG.maxFile) { toast('“' + f.name + '”은(는) 50MB를 넘어 첨부할 수 없어요.', 3000); continue; }
      const isImage = /^image\//i.test(f.type || '');
      S.detailPending.push({ tmpId: uuid(), file: f, url: isImage ? URL.createObjectURL(f) : null });
    }
    renderDetailAttachStrip();
    updateDetailSend();
  }
  function renderDetailAttachStrip() {
    const strip = $('dAttachStrip');
    if (!strip) return;
    strip.textContent = '';
    if (!S.detailPending.length) { strip.hidden = true; return; }
    strip.hidden = false;
    S.detailPending.forEach(function (pf) {
      const box = document.createElement('div');
      box.className = 'att';
      if (pf.url) {
        const img = document.createElement('img');
        img.className = 'att-thumb'; img.src = pf.url; img.alt = '';
        box.appendChild(img);
      } else {
        const ico = document.createElement('span');
        ico.className = 'att-ico'; ico.textContent = '📎'; ico.setAttribute('aria-hidden', 'true');
        box.appendChild(ico);
      }
      const nm = document.createElement('span');
      nm.className = 'att-name'; nm.textContent = pf.file.name;
      box.appendChild(nm);
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'att-rm'; rm.textContent = '✕';
      rm.setAttribute('aria-label', pf.file.name + ' 첨부 취소');
      rm.addEventListener('click', function () {
        if (pf.url) { try { URL.revokeObjectURL(pf.url); } catch (e) {} }
        S.detailPending = S.detailPending.filter(function (x) { return x.tmpId !== pf.tmpId; });
        renderDetailAttachStrip();
        updateDetailSend();
      });
      box.appendChild(rm);
      strip.appendChild(box);
    });
  }
  function scrollDetailToBottom() {
    const sc = $('detailScroll');
    if (!sc) return;
    requestAnimationFrame(function () { sc.scrollTop = sc.scrollHeight; });
  }
  function detailSend() {
    if (!S.cryptoKey || !S.detailId) return;
    const it = detailItem();
    if (!it) return;
    const input = $('dInput');
    const rawText = input.value;
    const text = cleanText(rawText);
    const files = S.detailPending.slice();
    if (!text && !files.length) return;
    input.value = '';
    detailAutosize(input);
    const rcpt = recipientOf(it);
    const to = rcpt.to;
    const ctx = { itemId: it.id, itemTitle: it.title, tos: rcpt.tos, draftTarget: 'item:' + it.id, draftRaw: rawText };
    // v2.3.1: 초안은 여기서 지우지 않는다 — flushMessage 저장 성공 때만 정리(draftSettleSent).
    if (files.length) {
      S.detailPending = [];
      renderDetailAttachStrip();
      files.forEach(function (pf, i) {
        sendFileMessage(pf.file, i === 0 ? text : '', to, ctx);
      });
    } else {
      sendTextMessage(text, to, ctx);
    }
    updateDetailSend();
    setTimeout(scrollDetailToBottom, 80);
  }

  /* ================= 화면 전환 ================= */
  function setTab(tab) {
    S.tab = (tab === 'chat') ? 'chat' : 'queue';
    try { localStorage.setItem(CFG.tabLS, S.tab); } catch (e) {}
    const q = $('tabQueue'), c = $('tabChat');
    if (q && c) {
      q.classList.toggle('on', S.tab === 'queue');
      c.classList.toggle('on', S.tab === 'chat');
      q.setAttribute('aria-selected', S.tab === 'queue' ? 'true' : 'false');
      c.setAttribute('aria-selected', S.tab === 'chat' ? 'true' : 'false');
    }
    $('queueView').hidden = S.tab !== 'queue';
    $('chatView').hidden = S.tab !== 'chat';
    if (S.tab === 'chat') {
      render();
      const ci = $('input');
      if (ci) autosize(ci);   // v2.3.1: 숨은 동안 되살린 초안 높이를 보이게 된 지금 맞춘다
      scrollToBottom();
    }
    else { renderQueue(); }
  }

  /* ================= 컴포저 ================= */
  function autosize(el) {
    el.style.height = 'auto';
    if (!el.scrollHeight) return;   // 숨겨진 동안에는 높이를 계산할 수 없으니 건너뛴다
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }
  function updateSendBtn() {
    const input = $('input');
    const has = (cleanText(input.value).length > 0) || S.pendingFiles.length > 0;
    $('btnSend').disabled = !has;
  }
  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    for (const f of files) {
      if (f.size > CFG.maxFile) { toast('“' + f.name + '”은(는) 50MB를 넘어 첨부할 수 없어요.', 3000); continue; }
      const isImage = /^image\//i.test(f.type || '');
      S.pendingFiles.push({ tmpId: uuid(), file: f, url: isImage ? URL.createObjectURL(f) : null });
    }
    renderAttachStrip();
    updateSendBtn();
  }
  function renderAttachStrip() {
    const strip = $('attachStrip');
    strip.textContent = '';
    if (!S.pendingFiles.length) { strip.hidden = true; return; }
    strip.hidden = false;
    S.pendingFiles.forEach(function (pf) {
      const box = document.createElement('div');
      box.className = 'att';
      if (pf.url) {
        const img = document.createElement('img');
        img.className = 'att-thumb'; img.src = pf.url; img.alt = '';
        box.appendChild(img);
      } else {
        const ico = document.createElement('span');
        ico.className = 'att-ico'; ico.textContent = '📎'; ico.setAttribute('aria-hidden', 'true');
        box.appendChild(ico);
      }
      const nm = document.createElement('span');
      nm.className = 'att-name'; nm.textContent = pf.file.name;
      box.appendChild(nm);
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'att-rm'; rm.textContent = '✕';
      rm.setAttribute('aria-label', pf.file.name + ' 첨부 취소');
      rm.addEventListener('click', function () {
        if (pf.url) { try { URL.revokeObjectURL(pf.url); } catch (e) {} }
        S.pendingFiles = S.pendingFiles.filter(function (x) { return x.tmpId !== pf.tmpId; });
        renderAttachStrip();
        updateSendBtn();
      });
      box.appendChild(rm);
      strip.appendChild(box);
    });
  }

  /* ================= 항목 추가 시트 ================= */
  function applyAddOwner() {
    document.querySelectorAll('#segOwner .seg-btn').forEach(function (b) {
      const on = b.dataset.ownerOpt === S.addOwner;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  function openAddModal() {
    $('addErr').hidden = true;
    $('addTitleInput').value = '';
    $('addMemoInput').value = '';
    $('addLinkInput').value = '';
    S.addOwner = (S.filter !== 'all') ? S.filter : '똑띠';
    applyAddOwner();
    openModalUI('addModal');
    setTimeout(function () { try { $('addTitleInput').focus(); } catch (e) {} }, 80);
  }
  function saveAdd() {
    const title = $('addTitleInput').value.replace(/\s+/g, ' ').trim();
    const memo = $('addMemoInput').value.replace(/\s+/g, ' ').trim();
    const linkRaw = $('addLinkInput').value.trim();
    const err = $('addErr');
    err.hidden = true;
    if (!title) { err.textContent = '제목을 입력해 주세요.'; err.hidden = false; return; }
    if (linkRaw && !/^https?:\/\//i.test(linkRaw)) { err.textContent = '링크는 http:// 또는 https://로 시작해야 해요.'; err.hidden = false; return; }
    const item = addItem(S.addOwner, title, memo, linkRaw);
    if (!item) { err.textContent = '제목을 입력해 주세요.'; err.hidden = false; return; }
    closeModalUI('addModal');
    if (S.filter !== 'all' && S.filter !== item.owner) S.filter = 'all';
    renderQueue();
    updateCounts();
    const list = $('queueList');
    if (list) list.scrollTop = 0;
    toast('항목을 추가했어요', 1800);
  }

  /* ================= 테마·설정 ================= */
  function applyTheme() {
    const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = S.theme === 'dark' || (S.theme !== 'light' && sysDark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.querySelectorAll('#segTheme .seg-btn').forEach(function (b) {
      b.classList.toggle('on', b.dataset.themeOpt === S.theme);
    });
  }
  function applyEnter() {
    document.querySelectorAll('#segEnter .seg-btn').forEach(function (b) {
      b.classList.toggle('on', b.dataset.enterOpt === S.enter);
    });
  }
  function loadSettings() {
    try { S.theme = localStorage.getItem(CFG.themeLS) || 'auto'; } catch (e) { S.theme = 'auto'; }
    if (['auto', 'light', 'dark'].indexOf(S.theme) < 0) S.theme = 'auto';
    try { S.enter = localStorage.getItem(CFG.enterLS) || 'newline'; } catch (e) { S.enter = 'newline'; }
    if (['newline', 'send'].indexOf(S.enter) < 0) S.enter = 'newline';
    try { S.installDismissed = localStorage.getItem(CFG.installLS) === '1'; } catch (e) {}
    try { S.to = normOwner(localStorage.getItem(CFG.toLS) || '똑띠'); } catch (e) { S.to = '똑띠'; }
    try { S.tab = localStorage.getItem(CFG.tabLS) === 'chat' ? 'chat' : 'queue'; } catch (e) { S.tab = 'queue'; }
    applyTheme();
    applyEnter();
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', function () { if (S.theme === 'auto') applyTheme(); });
    }
  }

  /* ================= 설치(PWA) 배너 ================= */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function showInstallBanner(mode) {
    const b = $('installBanner');
    if (!b || isStandalone()) return;
    b.dataset.mode = mode;
    if (mode === 'ios') {
      $('installText').textContent = '공유 버튼을 누른 뒤 ‘홈 화면에 추가’를 선택하면 앱처럼 열려요.';
      $('btnInstall').hidden = true;
    } else {
      $('installText').innerHTML = '홈 화면에 <strong>靑林밀린업무방</strong> 앱으로 설치해 두세요.';
      $('btnInstall').hidden = false;
    }
    b.hidden = false;
  }
  function hideInstallBanner(remember) {
    const b = $('installBanner');
    if (b) b.hidden = true;
    if (remember) { S.installDismissed = true; try { localStorage.setItem(CFG.installLS, '1'); } catch (e) {} }
  }
  function setupInstall() {
    if (isStandalone()) return;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      S.installEvent = e;
      S.installMode = 'android';
      if (S.loaded && !S.installDismissed) showInstallBanner('android');
    });
    window.addEventListener('appinstalled', function () { S.installEvent = null; hideInstallBanner(true); });
    const ua = navigator.userAgent || '';
    if (/iphone|ipad|ipod/i.test(ua) && !S.installDismissed) {
      S.installMode = 'ios';
      if (S.loaded) showInstallBanner('ios');
    }
  }

  /* ================= 키 없음 화면 ================= */
  function showGate(errMsg) {
    window.__appBooted = true;
    if (window.__hideFatal) window.__hideFatal();
    $('gate').hidden = false;
    $('appbar').hidden = true;
    $('tabs').hidden = true;
    $('queueView').hidden = true;
    $('chatView').hidden = true;
    if (errMsg) {
      const e = $('keyErr');
      e.textContent = errMsg;
      e.hidden = false;
    }
  }
  async function saveKeyFromGate() {
    const val = $('keyInput').value.trim();
    const err = $('keyErr');
    err.hidden = true;
    if (!val) { err.textContent = '전용 키를 붙여넣어 주세요.'; err.hidden = false; return; }
    let ok = false;
    try { ok = await connect(val); } catch (e) { ok = false; }
    if (!ok) {
      err.textContent = '키가 올바르지 않아요. 전용 링크의 #key= 뒤 값을 그대로 붙여넣어 주세요.';
      err.hidden = false;
      return;
    }
    try { localStorage.setItem(CFG.keyLS, S.secret); } catch (e) {}
    $('keyInput').value = '';
    await enterApp();
  }

  async function enterApp() {
    window.__appBooted = true;
    if (window.__hideFatal) window.__hideFatal();
    navInit();   // v2.5.1: 뒤로가기 스택 기준점(현재 history 칸을 depth 0 으로)
    $('gate').hidden = true;
    $('appbar').hidden = false;
    $('tabs').hidden = false;
    S.loaded = true;
    loadLocalData();
    if (!loadLocalQueues()) {
      for (const o of OWNERS) {
        const st = S.queues[o];
        st.items = initialSeed();
        st.rev = 0; st.dirty = false; st.rowId = null; st.ready = true;
        st.ver = 0; st.pushedVer = -1;
      }
      mergeItems();
      persistQueues();
    }
    // 오프라인 대기 중인 첨부 복원 + 미리보기 URL
    for (const m of S.messages) {
      if (!m.id && (m.kind === 'image' || m.kind === 'file')) {
        const blob = await idbGet(m.localId);
        if (blob && m.kind === 'image') {
          const url = URL.createObjectURL(blob);
          S.blobUrls.set('local:' + m.localId, url);
        }
      }
    }
    applyTheme();
    applyEnter();
    renderCtxBar();
    updateCounts();
    setTab(S.tab);
    restoreChatDraft();   // v2.3.1: 저장해 둔 지시 채팅 초안 복원
    renderQueue();
    render();
    updateConn();
    scrollToBottom();
    if (S.installMode && !S.installDismissed) showInstallBanner(S.installMode);
    pull().then(function () { if (S.tab === 'chat') scrollToBottom(); });
    startTimers();
  }

  function stopTimers() {
    if (S.pollTimer) { clearInterval(S.pollTimer); S.pollTimer = null; }
    if (S.retryTimer) { clearInterval(S.retryTimer); S.retryTimer = null; }
  }
  function startTimers() {
    // v2.3: 백그라운드로 들어가면 stopTimers 로 완전히 멈춘다. 포그라운드 복귀 때 다시 시작.
    if (!S.pollTimer) S.pollTimer = setInterval(function () { if (!document.hidden) pull(); }, CFG.pollMs);
    if (!S.retryTimer) S.retryTimer = setInterval(function () { if (!document.hidden) retryPending(); }, CFG.retryMs);
  }

  /* ================= 이벤트 ================= */
  function bindEvents() {
    const input = $('input');
    input.addEventListener('input', function () { autosize(input); updateSendBtn(); draftSetChat(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        if (S.enter === 'send') { e.preventDefault(); send(); }
      }
    });
    $('btnSend').addEventListener('click', send);

    $('fileInput').addEventListener('change', function (e) {
      addFiles(e.target.files);
      e.target.value = '';
    });
    // 모바일에서 붙여넣은 이미지·파일도 첨부할 수 있게
    input.addEventListener('paste', function (e) {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const files = [];
      for (const it of items) {
        if (it.kind === 'file') {
          const f = it.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) { e.preventDefault(); addFiles(files); }
    });

    $('chatInner').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const el = btn.closest('.msg');
      if (!el) return;
      const m = S.messages.find(function (x) { return x.localId === el.dataset.id; });
      if (!m) return;
      const act = btn.dataset.act;
      if (act === 'copy') copyOne(m);
      else if (act === 'delete') askDelete(m);
      else if (act === 'retry') flushMessage(m);
      else if (act === 'open') openLightboxFor(m);
      else if (act === 'download') downloadMsg(m, btn);
    });

    // 화면 탭
    $('tabQueue').addEventListener('click', function () { setTab('queue'); });
    $('tabChat').addEventListener('click', function () { setTab('chat'); });

    // 확인 대기: 필터 칩 · 카드 버튼 · 항목 추가
    $('ownerChips').addEventListener('click', function (e) {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      S.filter = chip.dataset.filter || 'all';
      const list = $('queueList');
      if (list) list.scrollTop = 0;
      updateCounts();
      renderQueue();
    });
    $('stateChips').addEventListener('click', function (e) {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      S.stateFilter = RSTATES.indexOf(chip.dataset.sfilter) >= 0 ? chip.dataset.sfilter : 'all';
      const list = $('queueList');
      if (list) list.scrollTop = 0;
      updateCounts();
      renderQueue();
    });
    $('queueList').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-act]');
      if (btn) {
        const card = btn.closest('.card');
        if (!card) return;
        if (btn.dataset.act === 'assign') { if (btn.dataset.owner) toggleItemOwner(card.dataset.id, btn.dataset.owner); }
        // v2.5.0: 지시 채팅 탭으로 옮기지 않고 그 카드 바로 아래에 인라인 입력창을 펼친다
        else if (btn.dataset.act === 'instruct') toggleInlineInstruction(card.dataset.id);
        else if (btn.dataset.act === 'done') completeItem(card.dataset.id);
        return;
      }
      if (e.target.closest('.inline-instr')) return;   // 인라인 입력창 안 클릭은 상세 열기로 번지지 않게
      if (e.target.closest('a')) return;
      const card = e.target.closest('.card');
      if (card) openDetail(card.dataset.id);
    });
    $('queueList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('button, a, textarea, input, label, .inline-instr')) return;
      const card = e.target.closest('.card');
      if (!card) return;
      e.preventDefault();
      openDetail(card.dataset.id);
    });
    $('btnAdd').addEventListener('click', openAddModal);
    document.querySelectorAll('#segOwner .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.addOwner = b.dataset.ownerOpt;
        applyAddOwner();
      });
    });
    $('btnAddSave').addEventListener('click', saveAdd);
    ['addTitleInput', 'addMemoInput', 'addLinkInput'].forEach(function (id) {
      $(id).addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && id !== 'addMemoInput' && !e.isComposing) { e.preventDefault(); saveAdd(); }
      });
    });

    // 받는 비서 · 연결 항목
    $('rcptPills').addEventListener('click', function (e) {
      const b = e.target.closest('.rcpt');
      if (!b) return;
      S.to = normOwner(b.dataset.to);
      try { localStorage.setItem(CFG.toLS, S.to); } catch (e2) {}
      renderCtxBar();
    });
    $('btnItemClear').addEventListener('click', function () {
      S.itemCtx = null;
      renderCtxBar();
    });

    // 토스트 되돌리기
    $('toastAct').addEventListener('click', function () {
      if (typeof S.toastAction === 'function') {
        const fn = S.toastAction;
        S.toastAction = null;
        fn();
      }
    });

    $('btnSettings').addEventListener('click', function () { openModalUI('settingsModal'); });
    $('btnCopyAll').addEventListener('click', copyAll);

    document.querySelectorAll('#segTheme .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.theme = b.dataset.themeOpt;
        try { localStorage.setItem(CFG.themeLS, S.theme); } catch (e) {}
        applyTheme();
      });
    });
    document.querySelectorAll('#segEnter .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.enter = b.dataset.enterOpt;
        try { localStorage.setItem(CFG.enterLS, S.enter); } catch (e) {}
        applyEnter();
      });
    });

    document.querySelectorAll('.modal').forEach(function (modal) {
      modal.addEventListener('click', function (e) { if (e.target === modal) closeModalUI(modal.id); });
      modal.querySelectorAll('[data-close]').forEach(function (b) {
        b.addEventListener('click', function () { closeModalUI(modal.id); });
      });
    });

    $('btnConfirmNo').addEventListener('click', function () { S.confirmTarget = null; closeModalUI('confirmModal'); });
    $('btnConfirmYes').addEventListener('click', function () {
      const m = S.confirmTarget; S.confirmTarget = null;
      closeModalUI('confirmModal');
      if (m) deleteMessage(m);
    });

    $('btnCopySelect').addEventListener('click', function () {
      const ta = $('copyArea'); ta.focus(); ta.select();
      try { document.execCommand('copy'); toast('복사했어요', 1400); } catch (e) {}
    });

    $('btnLbClose').addEventListener('click', closeLightbox);
    $('lightbox').addEventListener('click', function (e) { if (e.target === $('lightbox')) closeLightbox(); });
    $('btnLbDownload').addEventListener('click', function () {
      if (!S.lightbox) return;
      const a = document.createElement('a');
      a.href = S.lightbox.url; a.download = S.lightbox.name || 'photo.jpg';
      document.body.appendChild(a); a.click(); a.remove();
      toast('원본 저장을 시작했어요', 1500);
    });

    $('btnKeySave').addEventListener('click', saveKeyFromGate);
    $('keyInput').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveKeyFromGate(); });

    // ── 항목 상세 보기: 뒤로 · 완료 · 탭 · 갤러리 · 첨부 · 항목 코멘트 ──
    $('btnDetailBack').addEventListener('click', closeDetail);
    $('btnDetailDone').addEventListener('click', function () {
      if (S.detailId) completeItem(S.detailId);
    });
    $('detailAsg').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-owner]');
      if (!b || !S.detailId) return;
      toggleItemOwner(S.detailId, b.dataset.owner);
    });
    $('detailTabs').addEventListener('click', function (e) {
      const b = e.target.closest('.dtab');
      if (b && b.dataset.tab) selectDetailTab(b.dataset.tab);
    });
    $('gallery').addEventListener('click', function (e) {
      const b = e.target.closest('.gal-item');
      if (!b) return;
      const it = detailItem();
      if (!it) return;
      const att = (it.attachments || []).find(function (a) { return a.id === b.dataset.attId; });
      if (att) openAttLightbox(att);
    });
    $('btnHtmlDl').addEventListener('click', function () { if (S.detailAtt) saveAttFile(S.detailAtt, $('btnHtmlDl')); });
    $('btnHtmlOpen').addEventListener('click', function () { if (S.detailAtt) openAttNewTab(S.detailAtt); });
    $('btnPdfOpen').addEventListener('click', function () { if (S.detailAtt) openAttNewTab(S.detailAtt); });
    $('btnPdfDl').addEventListener('click', function () { if (S.detailAtt) saveAttFile(S.detailAtt, $('btnPdfDl')); });

    $('threadList').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const el = btn.closest('.msg');
      if (!el) return;
      const m = S.messages.find(function (x) { return x.localId === el.dataset.id; });
      if (!m) return;
      const act = btn.dataset.act;
      if (act === 'copy') copyOne(m);
      else if (act === 'delete') askDelete(m);
      else if (act === 'retry') flushMessage(m);
      else if (act === 'open') openLightboxFor(m);
      else if (act === 'download') downloadMsg(m, btn);
    });

    const dInput = $('dInput');
    dInput.addEventListener('input', function () { detailAutosize(dInput); updateDetailSend(); if (S.detailId) draftSetItem(S.detailId, dInput.value); });
    dInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        if (S.enter === 'send') { e.preventDefault(); detailSend(); }
      }
    });
    $('dSend').addEventListener('click', detailSend);
    $('dFileInput').addEventListener('change', function (e) {
      addDetailFiles(e.target.files);
      e.target.value = '';
    });
    dInput.addEventListener('paste', function (e) {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const files = [];
      for (const cit of items) {
        if (cit.kind === 'file') {
          const f = cit.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) { e.preventDefault(); addDetailFiles(files); }
    });

    $('btnInstall').addEventListener('click', async function () {
      const ev = S.installEvent;
      if (!ev) { hideInstallBanner(false); return; }
      try { await ev.prompt(); await (ev.userChoice || Promise.resolve()); } catch (e) {}
      S.installEvent = null;
      hideInstallBanner(false);
    });
    $('btnInstallClose').addEventListener('click', function () { hideInstallBanner(true); });

    // v2.3: 상세 스크롤 위치 기억(다시 열 때 복원·숨김 때 저장)
    const dScroll = $('detailScroll');
    if (dScroll) {
      dScroll.addEventListener('scroll', function () { S.detailScrollY = dScroll.scrollTop; }, { passive: true });
      const cancelRestore = function () { S.detailRestore = null; };
      dScroll.addEventListener('touchstart', cancelRestore, { passive: true });
      dScroll.addEventListener('wheel', cancelRestore, { passive: true });
      dScroll.addEventListener('pointerdown', cancelRestore, { passive: true });
    }

    window.addEventListener('online', function () {
      S.online = true;
      updateConn();
      pull().then(retryPending);
    });
    window.addEventListener('offline', function () {
      S.online = false;
      updateConn();
    });
    // v2.3: 백그라운드일 때 폴링을 멈추고, 포그라운드 복귀 시 조용히 1회 갱신 + 화면 복구 점검
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        captureDrafts();   // v2.3.1: 다른 앱으로 전환하기 직전 초안을 한 번 더 저장
        stopTimers();
        return;
      }
      if (!S.loaded) return;   // 초기화 미완이면 인라인 안전 가드가 복구 안내를 띄운다
      repairAppIfBroken();
      startTimers();
      pull().then(retryPending);
    });
    // bfcache 복귀(pageshow persisted): 상태를 다시 확인하고 필요하면 화면을 복구한다
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      if (S.loaded) {
        repairAppIfBroken();
        startTimers();
        if (!document.hidden) pull().then(retryPending);
      } else if (!S.booting) {
        safeBoot();
      }
    });
    // v2.3.1: 페이지를 떠나기 직전(새로고침·탭 닫기·앱 재실행) 현재 입력값을 확실히 저장
    window.addEventListener('pagehide', function () { captureDrafts(); });
    window.addEventListener('beforeunload', function () { captureDrafts(); });
    // v2.5.1: Esc 는 지금 가장 위에 열린 겹침 하나만 닫는다(뒤로가기와 같은 nav 스택)
    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const top = S.navStack[S.navStack.length - 1];
      if (top) navClose(top);
    });
    // v2.5.1: 브라우저·안드로이드 뒤로가기 → 가장 위 겹침을 닫는다
    window.addEventListener('popstate', navOnPop);
  }

  /* ================= 시작 ================= */
  function readHashKey() {
    const h = location.hash || '';
    if (h.length < 2) return '';
    try {
      const p = new URLSearchParams(h.slice(1));
      return (p.get('key') || '').trim();
    } catch (e) { return ''; }
  }
  function clearHash() {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/secretary-inbox/sw.js', { scope: '/secretary-inbox/', updateViaCache: 'none' }).catch(function () {});
    }
  }

  function appBlankNow() {
    const bar = $('appbar'), gate = $('gate'), fat = $('fatalView');
    return (!bar || bar.hidden) && (!gate || gate.hidden) && (!fat || fat.hidden);
  }
  // v2.3: 새 서비스워커가 들어왔을 때 자동 새로고침해도 안전한지(읽던 상세·입력·첨부·모달·백그라운드가 아닐 때만).
  window.__inboxCanAutoReload = function () {
    try {
      if (document.hidden || !S.loaded) return false;
      if (S.navStack.length) return false;   // v2.5.1: 뒤로가기로 열린 겹침이 하나라도 있으면 새로고침하지 않는다
      const dv = $('detailView');
      if (dv && !dv.hidden) return false;
      if (S.pendingFiles.length || S.detailPending.length || S.inlinePending.length || S.itemCtx || S.inlineId) return false;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return false;
      const openModal = Array.prototype.some.call(document.querySelectorAll('.modal'), function (m) { return !m.hidden; });
      if (openModal) return false;
      const lb = $('lightbox');
      if (lb && !lb.hidden) return false;
      if (anyQueueDirty()) return false;
      if (S.messages.some(function (m) { return !m.id && m.status !== 'saved'; })) return false;
      return true;
    } catch (e) { return false; }
  };
  // v2.3: 백그라운드 복귀 시 "화면이 비었거나 깨진 상태"만 조용히 되살린다.
  function repairAppIfBroken() {
    try {
      const fat = $('fatalView');
      if (fat && !fat.hidden) return;
      if (!S.loaded) return;
      if ($('appbar').hidden) $('appbar').hidden = false;
      if ($('tabs').hidden) $('tabs').hidden = false;
      if (S.tab === 'chat') {
        if ($('chatView') && $('chatView').hidden) $('chatView').hidden = false;
        const inner = $('chatInner');
        if (inner && !inner.children.length) render();
      } else {
        if ($('queueView') && $('queueView').hidden) $('queueView').hidden = false;
        const list = $('queueList');
        if (list && !list.children.length) renderQueue();
      }
      if (S.detailId) {
        const dv = $('detailView');
        const it = detailItem();
        if (!it) closeDetail();
        else if (dv.hidden) { dv.hidden = false; if (!$('detailTitle').textContent) fillDetail(it, true); }
        else if (!$('detailTitle').textContent) { fillDetail(it, true); syncDetailThread(true); }
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function boot() {
    loadSettings();
    setupInstall();
    if (!S.eventsBound) { bindEvents(); S.eventsBound = true; }
    registerSW();

    const hashKey = readHashKey();
    if (hashKey) { clearHash(); }
    let secret = '';
    try { secret = localStorage.getItem(CFG.keyLS) || ''; } catch (e) {}

    if (hashKey) {
      let ok = false;
      try { ok = await connect(hashKey); } catch (e) { ok = false; }
      if (ok) {
        try { localStorage.setItem(CFG.keyLS, S.secret); } catch (e) {}
        await enterApp();
        return;
      }
      if (!secret) { showGate('링크의 키가 올바르지 않아요. 전용 키를 아래에 붙여넣어 주세요.'); return; }
    }
    if (!secret) { showGate(); return; }
    let ok = false;
    try { ok = await connect(secret); } catch (e) { ok = false; }
    if (!ok) { showGate('저장된 키가 올바르지 않아요. 전용 키를 다시 붙여넣어 주세요.'); return; }
    await enterApp();
  }

  // v2.3: 초기화 예외가 나도 흰 화면 대신 복구 안내(‘다시 불러오기’)를 띄우는 최상위 가드
  function reportFatal(msg) {
    try {
      if (window.__showFatal) window.__showFatal(msg || '화면을 준비하다가 문제가 생겼어요. 아래 ‘다시 불러오기’를 눌러 주세요.');
    } catch (e) { /* ignore */ }
  }
  async function safeBoot() {
    if (S.booting) return;
    S.booting = true;
    try {
      await boot();
    } catch (err) {
      console.error(err);
      reportFatal();
    } finally {
      S.booting = false;
    }
  }
  window.addEventListener('error', function () {
    if (S.loaded) return;
    if (appBlankNow()) reportFatal();
  });
  window.addEventListener('unhandledrejection', function () {
    if (S.loaded) return;
    if (appBlankNow()) reportFatal();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeBoot);
  else safeBoot();
})();

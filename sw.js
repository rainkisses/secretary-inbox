/* 靑林밀린업무방(secretary-inbox) 서비스 워커 v2.5.2
 * - 캐시 이름: secretary-inbox-v2.5.2 (이 앱 전용 — 이전 버전 캐시는 activate 때 정리)
 * - 앱 셸(HTML·JS·CSS·아이콘)은 network-first + 타임아웃 → 실패·타임아웃·비정상 응답이면 캐시 폴백
 *   (느린 회선·백그라운드 복귀에서도 무한 대기·빈 화면 없음)
 * - activate 때 자기 캐시 prefix(secretary-inbox-*)만 정리 (다른 앱 캐시는 건드리지 않음)
 * - v2.3: networkFirst 에 타임아웃 추가, 비정상 응답도 캐시로 폴백, 폴백 응답에 X-Sec-Inbox-SW: cache 표시
 * - v2.3.2: 靑林밀린업무방 확정 아이콘 적용 (icons/icon.svg·icon-maskable.svg), 앱 자산 버전 ?v=2.3.2
 * - v2.3.3: 확정 아이콘 PNG 5종 교체 (icon-192·icon-512·icon-maskable-512·apple-touch-icon·favicon-32), manifest·index 에 PNG 아이콘 등록
 * - v2.3.4: 야무 상징색을 블랙&화이트에서 파랑(#2563EB · 다크 #3B82F6)으로 교체 — 칩·배지·받는 비서 점(아이콘)·선택 색, 앱 자산 버전 ?v=2.3.4
 * - v2.3.5: 야무 점 아이콘(.cd-y·.rd-y·--y-dot)의 그라데이션 고리 링을 없애고 똑띠·단디와 동일한 꽉 찬 단색 원(#2563EB · 다크 #3B82F6)으로 통일
 * - v2.4.0: 항목 담당 변경(똑띠 ↔ 단디 ↔ 야무) 스위치·큐 이동·담당 변경 코멘트, 앱 자산 버전 ?v=2.4.0
 * - v2.5.0: 카드 `지시·자료 남기기` → 그 카드 바로 아래 인라인 입력창(지시 채팅 탭으로 이동 없음)
 * - v2.5.1: 안드로이드·브라우저 뒤로가기(popstate) 지원 — 상세·인라인 지시·이미지 크게 보기·모달을 history 겹침 스택으로 열고 뒤로가기로 닫음, 앱 자산 버전 ?v=2.5.1
 * - v2.5.2: 뒤로가기 자가치유(겹침 스택 seq 재확정·열린 겹 강제 닫기·겹친 앱 칸 건너뛰기), HTML 미리보기 탭 유지(첨부 id 변경·폴링에도 본문으로 튕기지 않음), 확인 상태(state) 배지·필터, 담당 복수 지정(owners), 앱 자산 버전 ?v=2.5.2
 */
const VERSION = 'secretary-inbox-v2.5.2';
const PREFIX = 'secretary-inbox-';
const BASE = '/secretary-inbox/';
const NAV_TIMEOUT_MS = 3500;     // 화면(HTML) 네트워크 대기 최대 — 넘으면 캐시 셸로 즉시 폴백
const ASSET_TIMEOUT_MS = 4000;   // JS·CSS·아이콘 네트워크 대기 최대
const INSTALL_TIMEOUT_MS = 9000; // 설치(프리캐시) 때 파일 하나당 최대
const DEGRADED_MS = 20000;       // HTML 을 캐시로 폴백한 직후: 이 시간 동안은 자산도 캐시 즉시 응답(뒤에서 갱신)
let degradedUntil = 0;
const ASSETS = [
  BASE,
  BASE + 'index.html',
  BASE + 'style.css?v=2.5.2',
  BASE + 'app.js?v=2.5.2',
  BASE + 'manifest.webmanifest?v=2.5.2',
  BASE + 'icons/icon.svg?v=2.5.2',
  BASE + 'icons/icon-maskable.svg?v=2.5.2',
  BASE + 'icons/icon-192.png?v=2.5.2',
  BASE + 'icons/icon-512.png?v=2.5.2',
  BASE + 'icons/icon-maskable-512.png?v=2.5.2',
  BASE + 'icons/apple-touch-icon.png?v=2.5.2',
  BASE + 'icons/favicon-32.png?v=2.5.2'
];

// 타임아웃이 걸린 fetch (AbortController). 넘기면 reject → 호출부에서 캐시로 폴백.
function timedFetch(req, init, ms) {
  return new Promise(function (resolve, reject) {
    const ctrl = new AbortController();
    let settled = false;
    const timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      try { ctrl.abort(); } catch (e) { /* ignore */ }
      reject(new Error('SW_TIMEOUT'));
    }, ms);
    const opts = Object.assign({}, init || {}, { signal: ctrl.signal });
    fetch(req, opts).then(function (res) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    }, function (err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

function cacheKeyOf(reqUrl) {
  const u = new URL(reqUrl);
  u.search = '';
  u.hash = '';
  return u.href;
}

// 캐시 폴백 응답에 표시 헤더를 붙인다 (어느 경로로 받았는지 검증·디버깅용)
function markFromCache(res) {
  try {
    const headers = new Headers(res.headers);
    headers.set('X-Sec-Inbox-SW', 'cache');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: headers });
  } catch (e) {
    return res;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(VERSION);
      await Promise.allSettled(
        ASSETS.map(async (u) => {
          try {
            const abs = new URL(u, self.location.origin).href;
            const res = await timedFetch(abs, { cache: 'reload' }, INSTALL_TIMEOUT_MS);
            if (res && res.ok) await cache.put(cacheKeyOf(abs), res.clone());
          } catch (e) { /* 한 파일이 실패해도 설치는 계속 */ }
        })
      );
    } catch (e) { /* 오프라인이어도 설치는 계속 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))
      );
    } catch (e) { /* ignore */ }
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  const key = cacheKeyOf(req.url);
  const isNav = req.mode === 'navigate' || ((req.headers.get('accept') || '').indexOf('text/html') >= 0);
  const timeoutMs = isNav ? NAV_TIMEOUT_MS : ASSET_TIMEOUT_MS;

  // HTML 을 방금 캐시로 폴백했다면(느린 회선) 자산도 캐시로 즉시 그린다 — 빈 화면 시간을 줄인다.
  if (!isNav && Date.now() < degradedUntil) {
    try {
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) {
        timedFetch(req, { cache: 'no-store' }, timeoutMs).then(function (res) {
          if (res && res.ok) cache.put(key, res.clone()).catch(function () {});
        }).catch(function () {});
        return markFromCache(hit);
      }
    } catch (err) { /* 아래 네트워크 우선 경로로 */ }
  }

  let res = null;
  let failed = false;
  try {
    res = await timedFetch(req, { cache: 'no-store' }, timeoutMs);
  } catch (err) {
    failed = true;
    res = null;
  }

  if (!failed && res && res.ok) {
    try { await cache.put(key, res.clone()); } catch (err) { /* 캐시 저장 실패해도 응답은 그대로 */ }
    return res;
  }

  // 네트워크 실패·타임아웃·비정상(4xx/5xx) 응답 → 캐시 폴백 (빈 화면·무한 대기 금지)
  try {
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) {
      if (isNav) degradedUntil = Date.now() + DEGRADED_MS;
      return markFromCache(hit);
    }
    if (isNav) {
      const shell = (await cache.match(BASE + 'index.html', { ignoreSearch: true })) ||
                    (await cache.match(BASE, { ignoreSearch: true }));
      if (shell) {
        degradedUntil = Date.now() + DEGRADED_MS;
        return markFromCache(shell);
      }
    }
  } catch (err) { /* ignore */ }

  if (res) return res;   // 캐시에도 없고 서버가 준 응답(예: 404)은 그대로
  return new Response('offline', { status: 503, statusText: 'offline', headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // Supabase·CDN 등 외부 요청은 그대로 통과
  if (!url.pathname.startsWith(BASE)) return;           // 이 앱 범위 밖 요청은 손대지 않음
  event.respondWith(networkFirst(req));
});

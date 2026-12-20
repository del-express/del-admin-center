/* DEL Admin Center. Talks only to the configured admin API. No secrets stored in code. */
(function () {
'use strict';
var CFG = window.DEL_ADMIN_CONFIG || {};
var API = String(CFG.API_BASE || '').replace(/\/$/, '');
var $ = function (id) { return document.getElementById(id); };
var S = {
  lang: localStorage.getItem('dac_lang') || 'zh',
  token: sessionStorage.getItem('dac_token') || '',
  adminName: sessionStorage.getItem('dac_admin') || '',
  expiresAt: sessionStorage.getItem('dac_exp') || '',
  page: 'dashboard', list: null, listAt: 0, perf: {}, drawer: null, drawerTab: 'overview',
  filters: { q: '', account: '', profile: '', bank: '', weekly: '', kpi: '' }, sort: { col: 'name', dir: 1 }, pg: 0, size: 25,
  diag: { q: '', result: null, key: '' }, logs: null, sync: null, logF: { q: '', actor: '', action: '', result: '' }
};
function t(k, vars) { var d = window.DEL_I18N[S.lang] || {}; var s = d[k] !== undefined ? d[k] : (window.DEL_I18N.zh[k] || k); if (vars) Object.keys(vars).forEach(function (x) { s = s.replace('{' + x + '}', vars[x]); }); return s; }
function esc(v) { return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmtTime(v) { if (!v) return t('none'); var d = new Date(v); if (isNaN(d)) return esc(v); return d.toLocaleString(S.lang === 'zh' ? 'zh-CN' : 'en-US', { timeZone: 'America/New_York', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) + ' ET'; }
var toastTimer;
function toast(msg, kind) { $('toastBox').innerHTML = '<div class="toast ' + (kind || '') + '">' + esc(msg) + '</div>'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { $('toastBox').innerHTML = ''; }, 3200); }

var ICONS = {
  dashboard: 'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  drivers: 'M15 21v-2a5 5 0 00-5-5H7a5 5 0 00-5 5v2M12.5 7a4 4 0 11-8 0 4 4 0 018 0M16 4a4 4 0 010 7m1 3q5 1 5 7',
  onboarding: 'M9 4H5v17h14V4h-4M9 2h6v5H9zM8 14l3 3 5-6',
  matching: 'M10 13a5 5 0 007 0l4-4a5 5 0 00-7-7l-2 2M14 11a5 5 0 00-7 0l-4 4a5 5 0 007 7l2-2',
  login: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4',
  banking: 'M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
  weekly: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
  qualification: 'M2 9l10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7',
  payments: 'M3 5h18v14H3zM3 10h18M7 15h4',
  noshow: 'M12 3a9 9 0 100 18 9 9 0 000-18M9 9l6 6m0-6l-6 6',
  logs: 'M3 11a9 9 0 119 10M3 4v7h6m3-4v6l4 2',
  sync: 'M3 10a9 9 0 0116-4l2 3m0-6v6h-6M21 14a9 9 0 01-16 4l-2-3m0 6v-6h6',
  settings: 'M12 9a3 3 0 100 6 3 3 0 000-6M4 12h2m12 0h2M12 4v2m0 12v2M6.3 6.3l1.4 1.4m8.6 8.6l1.4 1.4M6.3 17.7l1.4-1.4m8.6-8.6l1.4-1.4',
  search: 'M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6',
  download: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
  check: 'M4 12l5 5L20 6', clock: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 7v5l3 2', warn: 'M12 3L2 21h20zM12 9v5m0 3v.2',
  bank: 'M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20', link: 'M10 13a5 5 0 007 0l4-4a5 5 0 00-7-7l-2 2M14 11a5 5 0 00-7 0l-4 4a5 5 0 007 7l2-2',
  close: 'M6 6l12 12M18 6L6 18', calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18'
};
function icon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + (ICONS[k] || '') + '"/></svg>'; }

/* ---------- API ---------- */
function api(method, path, body) {
  var h = { 'Content-Type': 'application/json' };
  if (S.token) h.Authorization = 'Bearer ' + S.token;
  var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, method === 'POST' ? 30000 : 45000) : null;
  return fetch(API + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined }).then(function (r) {
    return r.json().catch(function () { return { ok: false, code: 'bad_response' }; }).then(function (j) {
      j = j || {}; j._status = r.status;
      if (r.status === 401 && path !== '/api/admin/login') { signOutLocal(); showLogin(t('sessionExpired')); }
      return j;
    });
  }).catch(function (e) { return { ok: false, code: (e && e.name === 'AbortError') ? 'timeout' : 'network_error', _status: 0 }; }).then(function (j) { if (timer) clearTimeout(timer); return j; });
}

/* ---------- auth ---------- */
function signOutLocal() { S.token = ''; S.adminName = ''; ['dac_token', 'dac_admin', 'dac_exp'].forEach(function (k) { sessionStorage.removeItem(k); }); }
function showLogin(msg) {
  $('appView').hidden = true; $('side').hidden = true; closeDrawer(); closeModal();
  $('loginView').hidden = false;
  if (msg) { $('loginErr').hidden = false; $('loginErr').textContent = msg; } else $('loginErr').hidden = true;
  applyLang();
}
function showApp() {
  $('loginView').hidden = true; $('appView').hidden = false; $('side').hidden = false;
  $('sideAdminName').textContent = S.adminName || 'admin';
  $('sideAvatar').textContent = (S.adminName || 'A').slice(0, 2).toUpperCase();
  $('sideAdminRole').textContent = t('fullAdmin');
  renderNav();
  var t0 = performance.now();
  loadList(false).then(function () { S.perf.first = Math.round(performance.now() - t0 + (performance.timing ? 0 : 0)); route(); });
}
$('loginForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var name = $('adminName').value.trim(), pw = $('pw').value;
  if (!name) { $('loginErr').hidden = false; $('loginErr').textContent = t('needName'); return; }
  $('loginBtn').disabled = true; $('loginBtn').textContent = t('loggingIn');
  api('POST', '/api/admin/login', { username: name, password: pw }).then(function (r) {
    $('loginBtn').disabled = false; $('loginBtn').textContent = t('login'); $('pw').value = '';
    if (!r.ok || !r.token) { $('loginErr').hidden = false; $('loginErr').textContent = r._status === 401 ? t('badPassword') : t('loginFailed'); return; }
    S.token = r.token; S.adminName = r.adminName || name; S.expiresAt = r.expiresAt || '';
    sessionStorage.setItem('dac_token', S.token); sessionStorage.setItem('dac_admin', S.adminName); sessionStorage.setItem('dac_exp', S.expiresAt);
    if (!location.hash) location.hash = '#dashboard';
    showApp();
  });
});
$('logoutBtn').addEventListener('click', function () { api('POST', '/api/admin/logout', {}).then(function () { signOutLocal(); showLogin(); }); });

/* ---------- language ---------- */
function applyLang() {
  document.documentElement.lang = S.lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
  $('langBtn').textContent = S.lang === 'zh' ? 'English' : '中文';
  $('langBtnLogin').textContent = S.lang === 'zh' ? 'English' : '中文';
  applyEnvLabels();
  if (!$('side').hidden) { renderNav(); $('sideAdminRole').textContent = t('fullAdmin'); route(true); if (S.drawer) renderDrawer(); }
}
var IS_PROD = String(CFG.ENV_LABEL || '').toLowerCase() === 'prod';
function isProd() { return IS_PROD; }
if (IS_PROD && window.DEL_I18N) { ['zh', 'en'].forEach(function (L) { var d = window.DEL_I18N[L]; if (d && d.prodEnv) { d.testEnv = d.prodEnv; d.testShort = d.prodShort; } }); }
function applyEnvLabels() {
  if (!IS_PROD) return;
  document.title = S.lang === 'zh' ? 'DEL Admin Center · 生产环境' : 'DEL Admin Center · Production';
  document.querySelectorAll('[data-i18n="testEnv"]').forEach(function (el) { el.textContent = t('prodEnv'); el.classList.remove('orange'); el.classList.add('green'); });
  document.querySelectorAll('[data-i18n="testShort"]').forEach(function (el) { el.textContent = t('prodShort'); el.classList.remove('orange'); el.classList.add('green'); });
  document.querySelectorAll('[data-i18n="loginHint"]').forEach(function (el) { el.textContent = t('prodLoginHint'); });
  document.querySelectorAll('[data-i18n="password"]').forEach(function (el) { el.textContent = t('prodPassword'); });
}
applyEnvLabels();
function toggleLang() { S.lang = S.lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('dac_lang', S.lang); applyLang(); }
$('langBtn').addEventListener('click', toggleLang); $('langBtnLogin').addEventListener('click', toggleLang);

/* ---------- sidebar ---------- */
var NAV = [
  ['dashboard', 'navDashboard', 'zhDashboard', 'dashboard'],
  ['grp', 'grpDriver'],
  ['drivers', 'navDrivers', 'zhDrivers', 'drivers'], ['onboarding', 'navOnboarding', 'zhOnboarding', 'onboarding'], ['matching', 'navMatching', 'zhMatching', 'matching'], ['login', 'navLogin', 'zhLogin', 'login'],
  ['grp', 'grpOps'],
  ['banking', 'navBanking', 'zhBanking', 'banking'], ['weekly', 'navWeekly', 'zhWeekly', 'weekly'], ['qualification', 'navQualification', 'zhQualification', 'qualification'], ['payments', 'navPayments', 'zhPayments', 'payments'], ['noshow', 'navNoshow', 'zhNoshow', 'noshow'],
  ['grp', 'grpSystem'],
  ['logs', 'navLogs', 'zhLogs', 'logs'], ['sync', 'navSync', 'zhSync', 'sync'], ['settings', 'navSettings', 'zhSettings', 'settings']
];
function renderNav() {
  $('sideNav').innerHTML = NAV.filter(function (n) { return !(isProd() && n[0] === 'weekly'); }).map(function (n) {
    if (n[0] === 'grp') return '<small class="grp">' + esc(t(n[1])) + '</small>';
    var zh = t(n[2]);
    return '<button class="nav' + (S.page === n[0] ? ' on' : '') + '" data-page="' + n[0] + '">' + icon(n[3]) + '<span class="lbl">' + esc(t(n[1])) + '</span>' + (zh ? '<span class="zh">' + esc(zh) + '</span>' : '') + '</button>';
  }).join('');
}
$('sideNav').addEventListener('click', function (e) { var b = e.target.closest('[data-page]'); if (!b) return; location.hash = '#' + b.getAttribute('data-page'); closeMenu(); });
$('menuToggle').addEventListener('click', function () { var s = $('side'); s.classList.toggle('closed'); $('sideMask').hidden = s.classList.contains('closed'); });
$('sideMask').addEventListener('click', closeMenu);
function closeMenu() { if (window.innerWidth <= 950) { $('side').classList.add('closed'); $('sideMask').hidden = true; } }
if (window.innerWidth <= 950) $('side').classList.add('closed');

/* ---------- data ---------- */
function loadList(force) {
  return api('GET', '/api/admin/drivers' + (force ? '?fresh=1' : '')).then(function (r) {
    if (r.ok) {
      S.list = r; S.listAt = Date.now();
      var stamp = fmtTime((r._cache && r._cache.fetchedAt) || r.generatedAt || new Date().toISOString());
      $('loadedAt').textContent = stamp + (r.cached ? ' · ⚡' : '');
    } else if (r._status !== 401) toast(t('loadFailed'), 'err');
    return r;
  });
}
$('reloadBtn').addEventListener('click', function () {
  S.sync = null; S.logs = null;
  var p = S.page;
  loadList(true).then(function () {
    if (p === 'logs') pageLogs(true);
    else if (p === 'sync') pageSync(true);
    else route(true);
    if (S.drawer) openDrawer(S.drawer.profile.key, S.drawerTab, true);
  });
});
function drivers() { return (S.list && S.list.drivers) || []; }
function findRow(key) { return drivers().find(function (d) { return d.key === key || d.driverId === key || d.accountId === key; }); }

/* ---------- derived statuses ---------- */
function acctPill(s) {
  var m = { Active: ['stActive', 'green'], 'Pending Review': ['stPending', 'orange'], Onboarding: ['stOnboarding', 'blue'], Inactive: ['stInactive', 'gray'], Suspended: ['stSuspended', 'orange'], Banned: ['stBanned', 'red'] };
  var x = m[s] || ['stNone', 'gray']; return '<span class="pill ' + x[1] + '">' + esc(s && !m[s] ? s : t(x[0])) + '</span>';
}
function profileKind(d) {
  var ps = d.profileState, b = d.binding;
  if ((d.linkIssues || []).length || d.loginHealth === 'needs_review' || ps === 'pending_review' || b === 'claim_pending' || d.reviewCount) return 'review';
  if (ps === 'unclaimed' || b === 'unclaimed' || (d.loginHealth === 'unclaimed' && !(isProd() && d.driverId && ps === 'no_profile' && !b))) return 'unclaimed';
  if (ps === 'applicant' || b === 'applicant') return 'applicant';
  if (ps === 'no_profile') return 'noProfile';
  if (d.loginHealth === 'blocked' || d.loginHealth === 'restricted') return 'restricted';
  return 'matched';
}
function profilePill(d) { var k = profileKind(d); var m = { matched: ['pfMatched', 'green'], review: ['pfReview', 'red'], unclaimed: ['pfUnclaimed', 'red'], applicant: ['pfApplicant', 'blue'], noProfile: ['pfNoProfile', 'orange'], restricted: ['pfRestricted', 'orange'] }; return '<span class="pill ' + m[k][1] + '">' + esc(t(m[k][0])) + '</span>'; }
function bankKind(d) {
  if (d.finance === 'approved') return 'confirmed';
  if (d.finance === 'rejected') return 'rejected';
  if (d.finance === 'need_bank_info') return 'needInfo';
  if (/Submitted/.test(d.bank || '')) return 'submitted';
  return 'missing';
}
function bankPill(d) { var k = bankKind(d); var m = { confirmed: ['bkConfirmed', 'green'], submitted: ['bkSubmitted', 'orange'], missing: ['bkMissing', 'gray'], needInfo: ['bkNeedInfo', 'orange'], rejected: ['bkRejected', 'red'] }; return '<span class="pill ' + m[k][1] + '">' + esc(t(m[k][0])) + '</span>' + (d.bankLast4 ? ' <small>•••• ' + esc(d.bankLast4) + '</small>' : ''); }
function weeklyPill(d) { return '<span class="pill ' + (d.weeklyThisWeek ? 'green' : 'gray') + '">' + esc(t(d.weeklyThisWeek ? 'wkSubmitted' : 'wkMissing')) + '</span>'; }
function onbSteps(d) { var s = String(d.onboarding || ''); return /Submitted/.test(s) ? 1 : 0; }
function initials(n) { n = String(n || '').trim(); if (!n) return '?'; var p = n.split(/\s+/); return ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
var AVCOLORS = ['blue', 'purple', 'green', 'orange'];
function avatarHtml(name, key) { var h = 0; String(key || name).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 997; }); return '<span class="avatar ' + AVCOLORS[h % 4] + '">' + esc(initials(name)) + '</span>'; }
function driverCell(d) { return '<div class="line">' + avatarHtml(d.name, d.key) + '<div><b>' + esc(d.name || t('none')) + '</b><small>' + esc(d.driverId || d.applicantId || d.key) + '</small></div></div>'; }
function phoneCell(d) { var ph = esc((d && d.phone) || t('none')); return d && d.loggedIn ? ph + ' <span class="pill green sm">' + esc(t('loggedInBadge')) + '</span>' : ph; }
function kpiMatch(d, k) {
  var kpi = S.list && S.list.kpi; if (!k) return true;
  if (k === 'active') return d.accountStatus === 'Active';
  if (k === 'pendingReview') return d.accountStatus === 'Pending Review';
  if (k === 'missingBank') return !((/Submitted/.test(d.bank) || d.finance === 'approved') && d.finance !== 'need_bank_info');
  if (k === 'profileIssues') return profileIssueKeys().has(String(d.key));
  if (k === 'weeklyNotSubmitted') return !d.weeklyThisWeek;
  return true;
}

/* ---------- routing ---------- */
function route(keep) {
  var p = (location.hash || '#dashboard').slice(1).split('?')[0];
  if (!NAV.some(function (n) { return n[0] === p; })) p = 'dashboard';
  if (isProd() && p === 'weekly') p = 'dashboard';
  if (S.page !== p && !keep) { S.pg = 0; }
  S.page = p; renderNav();
  var item = NAV.find(function (n) { return n[0] === p; });
  $('crumbPage').textContent = t(item[1]);
  var fn = { dashboard: pageDashboard, drivers: pageDrivers, onboarding: function () { pagePhase('onboarding'); }, matching: pageMatching, login: pageLogin, banking: pageBanking,
    weekly: function () { pagePhase('weekly'); }, qualification: function () { pagePhase('qualification'); }, payments: function () { pagePhase('payments'); }, noshow: function () { pagePhase('noshow'); },
    logs: pageLogs, sync: pageSync, settings: pageSettings }[p];
  fn();
}
window.addEventListener('hashchange', function () { route(); });
function head(title, sub, actions) { return '<div class="line mb"><div class="grow"><h1>' + esc(title) + '</h1>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' + (actions || '') + '</div>'; }

/* ---------- table helpers ---------- */
function pager(total, rerender) {
  var pages = Math.max(1, Math.ceil(total / S.size)); if (S.pg >= pages) S.pg = pages - 1;
  return '<div class="foot"><small>' + esc(t('total', { n: total })) + '</small><span class="grow"></span><small>' + esc(t('perPage')) + '</small><select id="pgSize">' + [25, 50, 100].map(function (n) { return '<option' + (n === S.size ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
    '<button id="pgPrev"' + (S.pg <= 0 ? ' disabled' : '') + '>' + esc(t('prev')) + '</button><small>' + esc(t('page', { p: S.pg + 1, n: pages })) + '</small><button id="pgNext"' + (S.pg >= pages - 1 ? ' disabled' : '') + '>' + esc(t('next')) + '</button></div>';
}
function bindPager(rerender) {
  if ($('pgSize')) $('pgSize').onchange = function () { S.size = Number(this.value); S.pg = 0; rerender(); };
  if ($('pgPrev')) $('pgPrev').onclick = function () { S.pg--; rerender(); };
  if ($('pgNext')) $('pgNext').onclick = function () { S.pg++; rerender(); };
}
function sortRows(rows, col, dir, getter) {
  return rows.slice().sort(function (a, b) { var x = getter(a, col), y = getter(b, col); x = x === undefined || x === null ? '' : x; y = y === undefined || y === null ? '' : y; if (typeof x === 'boolean') { x = x ? 1 : 0; y = y ? 1 : 0; } return (x > y ? 1 : x < y ? -1 : 0) * dir; });
}
function thSort(col, label) { return '<th class="sortable" data-sort="' + col + '">' + esc(label) + (S.sort.col === col ? '<span class="arr">' + (S.sort.dir > 0 ? '▲' : '▼') + '</span>' : '') + '</th>'; }

/* ---------- All Drivers ---------- */
function filteredDrivers() {
  var f = S.filters, q = f.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  var rows = drivers().filter(function (d) {
    if (!kpiMatch(d, f.kpi)) return false;
    if (f.account && d.accountStatus !== f.account) return false;
    if (f.profile && profileKind(d) !== f.profile) return false;
    if (f.bank && bankKind(d) !== f.bank) return false;
    if (f.weekly && (f.weekly === 'submitted') !== !!d.weeklyThisWeek) return false;
    if (q) {
      var hay = [d.name, d.email, d.key, d.driverId, d.applicantId, d.accountId].join(' ').toLowerCase();
      var ph = String(d.phone10 || '') + String(d.phone || '').replace(/\D/g, '');
      if (hay.indexOf(q) < 0 && !(qd && qd.length >= 3 && ph.indexOf(qd) >= 0)) return false;
    }
    return true;
  });
  var val = function (d, c) { return { name: (d.name || '').toLowerCase(), phone: d.phone10 || '', account: d.accountStatus || '', profile: profileKind(d), onboarding: d.onboarding || '', banking: bankKind(d), weekly: !!d.weeklyThisWeek }[c]; };
  return rows.slice().sort(function (a, b) { var x = val(a, S.sort.col), y = val(b, S.sort.col); var ex = x === '' || x === undefined, ey = y === '' || y === undefined; if (ex !== ey) return ex ? 1 : -1; if (typeof x === 'boolean') { x = x ? 1 : 0; y = y ? 1 : 0; } return (x > y ? 1 : x < y ? -1 : ((a.name || '') > (b.name || '') ? 1 : -1)) * S.sort.dir; });
}
/* v238: KPI cards are computed from the displayed drivers[] with exactly the predicates used by the card click filter. */
function profileIssueKeys() {
  var D = drivers(), keys = new Set();
  D.forEach(function (d) {
    var k = profileKind(d);
    if (d.binding === 'claim_pending' || k === 'unclaimed' || k === 'review' || d.profileState === 'pending_review') keys.add(String(d.key));
  });
  ((S.list && S.list.reviewLinks) || []).filter(function (r) { return !/weekly|attendance/i.test(String((r && (r.kind || r.source)) || '')); }).forEach(function (r) {
    var d = D.find(function (x) { return (r.candidates || []).indexOf(x.driverId) >= 0 || x.key === r.linkKey; });
    if (d) keys.add(String(d.key));
  });
  return keys;
}
function kpiFromRows() {
  var D = drivers(), pi = profileIssueKeys();
  return {
    total: D.length,
    active: D.filter(function (d) { return d.accountStatus === 'Active'; }).length,
    pendingReview: D.filter(function (d) { return d.accountStatus === 'Pending Review'; }).length,
    missingBank: D.filter(function (d) { return !((/Submitted/.test(d.bank) || d.finance === 'approved') && d.finance !== 'need_bank_info'); }).length,
    profileIssues: D.filter(function (d) { return pi.has(String(d.key)); }).length,
    weeklyNotSubmitted: D.filter(function (d) { return !d.weeklyThisWeek; }).length
  };
}
function kpiCards(active, opts) {
  var k = kpiFromRows();
  var hideProf = opts && opts.hideProfileIssues;
  var items = [['', 'kpiTotal', 'total', 'drivers', 'blue'], ['active', 'kpiActive', 'active', 'check', 'green'], ['pendingReview', 'kpiPending', 'pendingReview', 'clock', 'orange'], ['missingBank', 'kpiMissingBank', 'missingBank', 'bank', 'orange'], ['profileIssues', 'kpiProfileIssues', 'profileIssues', 'link', 'red'], ['weeklyNotSubmitted', 'kpiWeekly', 'weeklyNotSubmitted', 'calendar', 'gray']].filter(function (it) {
    if (isProd() && it[0] === 'weeklyNotSubmitted') return false;
    if (hideProf && it[0] === 'profileIssues') return false;
    return true;
  });
  return '<div class="cards" id="kpis">' + items.map(function (it) {
    var v = k[it[2]];
    return '<button class="card' + (active === it[0] ? ' active' : '') + '" data-kpi="' + it[0] + '"><span class="symbol ' + it[4] + '">' + icon(it[3]) + '</span><span><span class="cl">' + esc(t(it[1])) + '</span><b>' + (v === undefined ? '–' : esc(v)) + '</b></span></button>';
  }).join('') + '</div>';
}
function driverTable(rows, cols) {
  var page = rows.slice(S.pg * S.size, S.pg * S.size + S.size);
  var body = page.map(function (d) {
    return '<tr class="clickable" data-key="' + esc(d.key) + '"><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td><td>' + acctPill(d.accountStatus) + '</td><td>' + profilePill(d) + '</td><td>' + esc(d.onboarding || t('none')) + '</td><td>' + bankPill(d) + '</td>' + (isProd() ? '' : '<td>' + weeklyPill(d) + '</td>') + '<td><button class="link" data-view="' + esc(d.key) + '">' + esc(t('view')) + '</button></td></tr>';
  }).join('');
  return '<div class="scroll"><table><thead><tr>' + thSort('name', t('colDriver')) + thSort('phone', t('colPhone')) + thSort('account', t('colAccount')) + thSort('profile', t('colProfile')) + thSort('onboarding', t('colOnboarding')) + thSort('banking', t('colBanking')) + (isProd() ? '' : thSort('weekly', t('colWeekly'))) + '<th>' + esc(t('colAction')) + '</th></tr></thead><tbody>' + body + '</tbody></table></div>' + (page.length ? '' : '<div class="empty">' + esc(t('noRows')) + '</div>');
}
function pageDrivers() {
  var f = S.filters;
  $('page').innerHTML = head(t('navDrivers'), '', '<button id="csvBtn">' + icon('download') + esc(t('exportCsv')) + '</button>') + kpiCards(f.kpi) +
    '<div class="panel"><div class="tool"><div class="search">' + icon('search') + '<input id="q" placeholder="' + esc(t('searchPh')) + '" value="' + esc(f.q) + '"></div>' +
    sel('fAccount', f.account, [['', 'allAccount'], ['Active', 'stActive'], ['Pending Review', 'stPending'], ['Onboarding', 'stOnboarding'], ['Inactive', 'stInactive'], ['Suspended', 'stSuspended'], ['Banned', 'stBanned']]) +
    sel('fProfile', f.profile, [['', 'allProfile'], ['matched', 'pfMatched'], ['review', 'pfReview'], ['unclaimed', 'pfUnclaimed'], ['applicant', 'pfApplicant'], ['noProfile', 'pfNoProfile'], ['restricted', 'pfRestricted']]) +
    sel('fBank', f.bank, [['', 'allBank'], ['confirmed', 'bkConfirmed'], ['submitted', 'bkSubmitted'], ['missing', 'bkMissing'], ['needInfo', 'bkNeedInfo'], ['rejected', 'bkRejected']]) +
    (isProd() ? '' : sel('fWeekly', f.weekly, [['', 'allWeekly'], ['submitted', 'wkSubmitted'], ['missing', 'wkMissing']])) +
    '<button class="link" id="resetF">' + esc(t('reset')) + '</button><span class="grow"></span><small id="cnt"></small></div><div id="results"></div></div>';
  renderDriverResults();
  $('q').addEventListener('input', function () { var t0 = performance.now(); f.q = this.value; S.pg = 0; renderDriverResults(); S.perf.search = +(performance.now() - t0).toFixed(2); });
  [['fAccount', 'account'], ['fProfile', 'profile'], ['fBank', 'bank'], ['fWeekly', 'weekly']].forEach(function (x) { if (!$(x[0])) return; $(x[0]).onchange = function () { f[x[1]] = this.value; S.pg = 0; renderDriverResults(); }; });
  $('resetF').onclick = function () { S.filters = { q: '', account: '', profile: '', bank: '', weekly: '', kpi: '' }; S.pg = 0; pageDrivers(); };
  $('csvBtn').onclick = exportCsv;
  $('kpis').onclick = function (e) { var b = e.target.closest('[data-kpi]'); if (!b) return; var k = b.getAttribute('data-kpi'); f.kpi = f.kpi === k ? '' : k; S.pg = 0; pageDrivers(); };
}
function sel(id, val, opts) { return '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(t(o[1])) + '</option>'; }).join('') + '</select>'; }
function renderDriverResults() {
  var rows = filteredDrivers();
  $('results').innerHTML = driverTable(rows) + pager(rows.length);
  $('cnt').textContent = t('total', { n: rows.length });
  bindPager(renderDriverResults);
  $('results').querySelectorAll('[data-sort]').forEach(function (th) { th.onclick = function () { var c = th.getAttribute('data-sort'); if (S.sort.col === c) S.sort.dir *= -1; else S.sort = { col: c, dir: 1 }; renderDriverResults(); }; });
}
$('page').addEventListener('click', function (e) {
  var ob = e.target.closest('[data-onbview]'); if (ob) { S.onbView = ob.getAttribute('data-onbview'); pagePhase('onboarding'); return; }
  var v = e.target.closest('[data-view]'); if (v) { openDrawer(v.getAttribute('data-view'), v.getAttribute('data-tab') || 'overview'); return; }
  var tr = e.target.closest('tr[data-key]'); if (tr && !e.target.closest('button:not([data-view])')) openDrawer(tr.getAttribute('data-key'), tr.getAttribute('data-tab') || 'overview');
});
function csvCell(v) { v = String(v === undefined || v === null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function exportCsv() {
  var rows = filteredDrivers();
  var txt = '\ufeff' + [[t('colDriver'), 'ID', t('colPhone'), 'Email', t('colAccount'), t('colProfile'), t('colOnboarding'), t('colBanking')].concat(isProd() ? [] : [t('colWeekly')])].concat(rows.map(function (d) {
    return [d.name, d.driverId || d.applicantId || d.key, d.phone, d.email, d.accountStatus, profileKind(d), d.onboarding, bankKind(d)].concat(isProd() ? [] : [d.weeklyThisWeek ? 'submitted' : 'not_submitted']);
  })).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'del-admin-drivers-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Dashboard ---------- */
function pageDashboard() {
  var D = drivers(), s = (S.list && S.list.summary) || {};
  var loginIssues = D.filter(function (d) { return d.loginHealth && d.loginHealth !== 'ok' && !(isProd() && d.loginHealth === 'unclaimed'); });
  var finPending = D.filter(function (d) { return bankKind(d) === 'submitted'; });
  var review = ((S.list && S.list.reviewLinks) || []).filter(function (r) { return !/weekly|attendance/i.test(String((r && (r.kind || r.source)) || '')); }).length + D.filter(function (d) { return d.binding === 'claim_pending'; }).length;
  $('page').innerHTML = head(t('dashTitle'), t('testEnv')) + kpiCards('', { hideProfileIssues: isProd() }) +
    '<div class="cards four">' +
    dashCard('login', 'navLogin', loginIssues.length, 'login', 'red') + dashCard('banking', 'dashFinance', finPending.length, 'banking', 'orange') +
    dashCard('matching', 'reviewQueue', review, 'matching', 'purple') + dashCard('sync', 'navSync', '', 'sync', 'blue') + '</div>' +
    '<div class="panel"><div class="tool"><h3 class="grow">' + esc(t('dashLoginIssues')) + '</h3><button class="link" data-go="login">' + esc(t('goTo')) + ' ' + esc(t('navLogin')) + '</button></div>' +
    simpleTable(loginIssues.slice(0, 10), function (d) { return '<td>' + profilePill(d) + '</td><td>' + acctPill(d.accountStatus) + '</td><td><button class="link" data-view="' + esc(d.key) + '" data-tab="login">' + esc(t('view')) + '</button></td>'; }) + '</div>';
  $('kpis').onclick = function (e) { var b = e.target.closest('[data-kpi]'); if (!b) return; S.filters.kpi = b.getAttribute('data-kpi'); location.hash = '#drivers'; if (S.page === 'drivers') pageDrivers(); };
  $('page').querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { location.hash = '#' + b.getAttribute('data-go'); }; });
  $('page').querySelectorAll('[data-card]').forEach(function (b) { b.onclick = function () { location.hash = '#' + b.getAttribute('data-card'); }; });
}
function dashCard(page, label, val, ic, color) { return '<button class="card" data-card="' + page + '"><span class="symbol ' + color + '">' + icon(ic) + '</span><span><span class="cl">' + esc(t(label)) + '</span><b>' + (val === '' ? '›' : esc(val)) + '</b></span></button>'; }
function simpleTable(rows, extra, heads) {
  if (!rows.length) return '<div class="empty">' + esc(t('noRows')) + '</div>';
  return '<div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th>' + (heads || '') + '<th></th><th></th></tr></thead><tbody>' + rows.map(function (d) { return '<tr class="clickable" data-key="' + esc(d.key) + '"><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td>' + extra(d) + '</tr>'; }).join('') + '</tbody></table></div>';
}

/* ---------- Profile Matching page ---------- */
function pageMatching() {
  var D = drivers();
  var queue = D.filter(function (d) { return ['review', 'unclaimed', 'restricted'].indexOf(profileKind(d)) >= 0; });
  var claims = D.filter(function (d) { return d.binding === 'claim_pending'; });
  var rl = (S.list && S.list.reviewLinks) || [];
  $('page').innerHTML = head(t('navMatching'), t('matchRules')) +
    '<div class="panel mb"><div class="tool"><h3 class="grow">' + esc(t('reviewLinks')) + ' (' + rl.length + ')</h3></div>' +
    (rl.length ? '<div class="scroll"><table><thead><tr><th>Link</th><th>' + esc(t('source')) + '</th><th>' + esc(t('candidatesCol')) + '</th><th>' + esc(t('when')) + '</th><th>' + esc(t('colAction')) + '</th></tr></thead><tbody>' + rl.map(function (r) {
      return '<tr><td>' + esc(r.linkKey) + '</td><td>' + esc(r.kind) + ' · ' + esc(r.method) + '</td><td>' + esc((r.candidates || []).join(', ')) + '</td><td>' + fmtTime(r.updatedAt) + '</td><td>' + (r.candidates || []).map(function (c) { return '<button class="link" data-resolve="' + esc(r.linkKey) + '" data-decision="approve" data-target="' + esc(c) + '">' + esc(t('approveLink')) + ' ' + esc(c) + '</button>'; }).join('') + '<button class="link" data-resolve="' + esc(r.linkKey) + '" data-decision="reject">' + esc(t('rejectLink')) + '</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noReview')) + '</div>') + '</div>' +
    '<div class="panel mb"><div class="tool"><h3 class="grow">' + esc(t('claimPending')) + ' (' + claims.length + ')</h3></div>' +
    (claims.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('targetId')) + '</th><th>' + esc(t('colAction')) + '</th></tr></thead><tbody>' + claims.map(function (d) {
      return '<tr><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td><td>' + esc(d.pendingClaimId) + '</td><td><button class="link" data-view="' + esc(d.key) + '" data-tab="profile">' + esc(t('reviewMatch')) + '</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noReview')) + '</div>') + '</div>' +
    '<div class="panel"><div class="tool"><h3 class="grow">' + esc(t('reviewQueue')) + ' (' + queue.length + ')</h3></div>' +
    (queue.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('colAccount')) + '</th><th>' + esc(t('colProfile')) + '</th><th>' + esc(t('colAction')) + '</th></tr></thead><tbody>' + queue.map(function (d) {
      return '<tr class="clickable" data-key="' + esc(d.key) + '" data-tab="profile"><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td><td>' + acctPill(d.accountStatus) + '</td><td>' + profilePill(d) + '</td><td><button class="link" data-view="' + esc(d.key) + '" data-tab="profile">' + esc(t('view')) + '</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noReview')) + '</div>') + '</div>';
  $('page').querySelectorAll('[data-resolve]').forEach(function (b) {
    b.onclick = function () {
      var lk = b.getAttribute('data-resolve'), dec = b.getAttribute('data-decision'), tgt = b.getAttribute('data-target') || '';
      confirmModal(t('previewTitle'), '<div class="ba"><div><h3>' + esc(t('before')) + '</h3><div class="pair"><span>Link</span><b>' + esc(lk) + '</b></div><div class="pair"><span>' + esc(t('status')) + '</span><b>review</b></div></div><div><h3>' + esc(t('after')) + '</h3><div class="pair"><span>' + esc(t('status')) + '</span><b>' + (dec === 'approve' ? 'linked → ' + esc(tgt) : 'unlinked') + '</b></div></div></div><div class="note gray">' + esc(t('matchRules')) + '</div>', function () {
        return api('POST', '/api/admin/action', { op: 'resolve_link', key: tgt || lk, linkKey: lk, decision: dec, driverId: tgt }).then(afterAction);
      });
    };
  });
}

/* ---------- Login Diagnostics page ---------- */
function loadTestOtps() {
  var box = $('testOtpOut'); if (!box) return;
  box.innerHTML = '<div class="empty">' + esc(t('loading')) + '</div>';
  var q = $('testOtpPhone') ? $('testOtpPhone').value.trim() : '';
  api('GET', '/api/admin/test-otps' + (q ? '?phone=' + encodeURIComponent(q) : '')).then(function (r) {
    if (!r || !r.ok) { box.innerHTML = '<div class="empty">' + esc(t('loadFailed')) + '</div>'; return; }
    var rows = r.items || [];
    if (!rows.length) { box.innerHTML = '<div class="empty">' + esc(t('testOtpEmpty')) + '</div>'; return; }
    box.innerHTML = '<div class="scroll"><table><thead><tr><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('testOtpCode')) + '</th><th>' + esc(t('testOtpPurpose')) + '</th><th>' + esc(t('testOtpTime')) + '</th><th>' + esc(t('testOtpStatus')) + '</th><th></th></tr></thead><tbody>' +
      rows.map(function (x) {
        var st = x.expired ? '<span class="pill gray">' + esc(t('testOtpExpired')) + '</span>' : '<span class="pill green">' + esc(t('testOtpValid', { s: x.remainingSec })) + '</span>';
        var purp = x.purpose === 'reset' ? t('testOtpReset') : t('testOtpSetup');
        return '<tr><td><b>' + esc(x.phone) + '</b></td><td><code style="font-size:15px;font-weight:800;letter-spacing:2px;background:#eef4ff;color:#173953;padding:3px 8px;border-radius:6px">' + esc(x.code) + '</code></td><td>' + esc(purp) + '</td><td>' + fmtTime(x.createdAt) + '</td><td>' + st + '</td><td><button class="link" type="button" data-copy-otp="' + esc(x.code) + '">' + esc(t('testOtpCopy')) + '</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    box.querySelectorAll('[data-copy-otp]').forEach(function (btn) {
      btn.onclick = function () {
        var c = btn.getAttribute('data-copy-otp') || '';
        try { navigator.clipboard && navigator.clipboard.writeText(c); } catch (e) {}
        toast(t('testOtpCopied') + ': ' + c, 'ok');
      };
    });
  });
}
function pageLogin() {
  var D = drivers().filter(function (d) { return d.loginHealth && d.loginHealth !== 'ok'; });
  var otpPanel = !isProd() ? '<div class="panel mb" id="testOtpPanel"><div class="tool"><div class="grow"><h3 style="margin:0">' + esc(t('testOtpTitle')) + '</h3><small class="muted">' + esc(t('testOtpSub')) + '</small></div><div class="search" style="max-width:200px">' + icon('search') + '<input id="testOtpPhone" placeholder="9105550184"></div><button class="primary" id="testOtpRefreshBtn" type="button">' + esc(t('testOtpRefresh')) + '</button></div><div id="testOtpOut"></div></div>' : '';
  $('page').innerHTML = head(t('loginDiagTitle')) + otpPanel +
    '<div class="panel mb"><div class="tool"><div class="search">' + icon('search') + '<input id="dq" placeholder="' + esc(t('loginSearchPh')) + '" value="' + esc(S.diag.q) + '"></div><button class="primary" id="dqBtn">' + esc(t('search')) + '</button></div><div id="dqOut"></div></div>' +
    '<div class="panel"><div class="tool"><h3 class="grow">' + esc(t('dashLoginIssues')) + ' (' + D.length + ')</h3></div>' +
    (D.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('colAccount')) + '</th><th>' + esc(t('colProfile')) + '</th><th></th></tr></thead><tbody>' + D.map(function (d) {
      return '<tr class="clickable" data-key="' + esc(d.key) + '" data-tab="login"><td>' + driverCell(d) + '</td><td>' + esc(d.phone) + '</td><td>' + acctPill(d.accountStatus) + '</td><td>' + profilePill(d) + '</td><td><button class="link" data-view="' + esc(d.key) + '" data-tab="login">' + esc(t('view')) + '</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noRows')) + '</div>') + '</div>';
  $('dqBtn').onclick = runDiag;
  if ($('testOtpRefreshBtn')) { $('testOtpRefreshBtn').onclick = loadTestOtps; $('testOtpPhone').onkeydown = function (e) { if (e.key === 'Enter') loadTestOtps(); }; loadTestOtps(); } $('dq').onkeydown = function (e) { if (e.key === 'Enter') runDiag(); };
  if (S.diag.result) renderDiagOut();
}
function runDiag() {
  var q = $('dq').value.trim(); if (!q) return; S.diag.q = q;
  $('dqOut').innerHTML = '<div class="empty">' + esc(t('loading')) + '</div>';
  api('GET', '/api/admin/diagnose?q=' + encodeURIComponent(q)).then(function (r) { S.diag.result = r; renderDiagOut(); });
}
function renderDiagOut() {
  var r = S.diag.result, out = $('dqOut'); if (!out) return;
  if (!r || !r.ok) { out.innerHTML = '<div class="note red">' + esc(t('loadFailed')) + '</div>'; return; }
  if (!r.found) { out.innerHTML = '<div class="pad">' + issueBoxes(r.causes || [], null) + '<div class="note gray">' + esc(t('notFoundMsg')) + '</div></div>'; return; }
  out.innerHTML = '<div class="pad"><div class="line mb">' + avatarHtml(r.driver.profile.name, r.key) + '<div class="grow"><b>' + esc(r.driver.profile.name || t('none')) + '</b><br><small>' + esc(r.key) + '</small></div><button data-view="' + esc(r.key) + '" data-tab="login">' + esc(t('view')) + '</button></div>' + loginHtml(r.driver, r.causes) + '</div>';
  bindLoginButtons(out, r.driver, function () { runDiag(); });
}

/* ---------- login diagnostics rendering (page + drawer) ---------- */
var CAUSE_KEYS = { phone_not_found: 'PhoneNotFound', email_not_found: 'EmailNotFound', profile_conflict: 'ProfileConflict', former_phone: 'FormerPhone', unclaimed_account: 'Unclaimed', otp_send_failed: 'OtpFailed', rate_limited: 'RateLimited', suspended_banned: 'Suspended', backend_read_failed: 'Backend' };
var CHECK_LABELS = { account_status: 'Account Status', driver_id: 'Driver ID', profile_matching: 'Profile Matching', phone_verification: 'Phone Verification', email_verification: 'Email Verification', login_eligibility: 'Login Eligibility', last_otp_request: 'Last OTP Request', otp_delivery: 'OTP Delivery', failed_attempts: 'Failed Attempts' };
function checkValue(row) {
  var v = String(row.value || '');
  if (row.key === 'last_otp_request' && /^\d{4}-\d{2}/.test(v)) return fmtTime(v);
  return v.replace(/^none recorded$/, S.lang === 'zh' ? '无记录' : 'none recorded');
}
function issueBoxes(causes, dg) {
  causes = causes || [];
  if (!causes.length) {
    var rs = dg && dg.reasons ? dg.reasons.filter(function (x) { return x.code !== 'ok'; }) : [];
    if (!rs.length) return '<div class="note green"><b>' + esc(t('issueDetected')) + '</b><br>' + esc(t('noIssue')) + '</div>';
    return '<div class="note orange"><b>' + esc(t('issueDetected')) + '</b>' + rs.map(function (x) { return '<div>• ' + esc(S.lang === 'zh' ? x.zh : x.en) + '</div>'; }).join('') + '</div>';
  }
  return '<div class="note red"><b>' + esc(t('issueDetected')) + '</b>' + causes.map(function (c) { return '<div>• ' + esc(CAUSE_KEYS[c] ? t('cause' + CAUSE_KEYS[c]) : c) + ' <small>(' + esc(c) + ')</small></div>'; }).join('') + '</div>' +
    '<div class="note blue"><b>' + esc(t('recommendedAction')) + '</b>' + causes.map(function (c) { return '<div>• ' + esc(CAUSE_KEYS[c] ? t('rec' + CAUSE_KEYS[c]) : '') + '</div>'; }).join('') +
    (dg && dg.recommendedActions && dg.recommendedActions.length ? dg.recommendedActions.map(function (a) { return '<div>• ' + esc(typeof a === 'string' ? a : (S.lang === 'zh' ? a.zh : a.en) || '') + '</div>'; }).join('') : '') + '</div>';
}
function loginHtml(g, causes) {
  var lc = g.loginChecklist || { checklist: [], causes: [] };
  var cs = (causes || lc.causes || []).slice();
  var rows = (lc.checklist || []).map(function (r) {
    var cls = r.ok ? 'green' : (r.key === 'otp_delivery' && /Unknown/.test(r.value) ? 'gray' : 'red');
    return '<div class="check"><span>' + esc(CHECK_LABELS[r.key] || r.label) + '</span><span class="pill ' + cls + '">' + esc(checkValue(r)) + '</span></div>';
  }).join('');
  var reg = (g.registry || []).map(function (r) { return '<div class="pair"><span>' + esc(r.phone) + '</span><span class="pill ' + (r.role === 'Former' ? 'gray' : 'green') + '">' + esc(r.role === 'Former' ? t('former') : t('current')) + ' · ' + esc(r.state || '') + '</span></div>'; }).join('');
  return '<h3>' + esc(t('checklist')) + '</h3>' + rows + issueBoxes(cs, g.loginDiagnosis) +
    '<div class="rowbtn"><button data-lact="recheck">' + esc(t('recheck')) + '</button><button data-lact="phone">' + esc(t('updatePhone')) + '</button><button data-lact="unlock">' + esc(t('unlock')) + '</button><button class="danger" data-lact="revoke">' + esc(t('revokeSessions')) + '</button></div>' +
    (reg ? '<h3>' + esc(t('formerPhones')) + '</h3>' + reg : '');
}
function bindLoginButtons(root, g, refresh) {
  root.querySelectorAll('[data-lact]').forEach(function (b) {
    b.onclick = function () {
      var a = b.getAttribute('data-lact'), key = g.profile.key;
      if (a === 'recheck') { refresh(); return; }
      if (a === 'phone') { promptPhone(g, refresh); return; }
      if (a === 'unlock') { doAction({ op: 'clear_otp_limit', key: key }, g.version, t('unlocked'), refresh); return; }
      if (a === 'revoke') { confirmModal(t('revokeSessions'), '<p>' + esc(g.profile.name || key) + ' · ' + esc(key) + '</p>', function () { return doAction({ op: 'revoke_sessions', key: key }, g.version, t('revokedMsg'), refresh); }); }
    };
  });
}
function afterLocalWrite(key) {
  var c = cachedDetail(key);
  if (c && S.drawer && S.drawer.profile && S.drawer.profile.key === c.profile.key && !S.drawer._local) { S.drawer = c; renderDrawer(); return; }
  var row = findRow(key);
  if (row && S.drawer && S.drawer._local) { S.drawer = detailFromRow(row); }
  if (S.drawer) renderDrawer();
}
function promptPhone(g, refresh) {
  openModal('<h2>' + esc(t('updatePhone')) + '</h2><p>' + esc(g.profile.name || g.profile.key) + ' · ' + esc(g.profile.phone || t('none')) + '</p><div class="form"><label>' + esc(t('newPhone')) + '</label><input id="npPhone" placeholder="910-555-01xx"></div><div class="note gray">' + esc(t('driverCenterNote')) + '</div><div class="rowbtn"><span class="grow"></span><button id="mCancel">' + esc(t('cancel')) + '</button><button class="primary" id="mOk">' + esc(t('confirm')) + '</button></div>');
  $('mCancel').onclick = closeModal;
  $('mOk').onclick = function () { var p = $('npPhone').value.trim(); if (!p) return; closeModal(); doAction({ op: 'update_phone', key: g.profile.key, phone: p }, g.version, t('updatedPhone'), refresh); };
}

/* ---------- partial list/KPI/drawer patch from post-write verified response ---------- */
function patchListState(r) {
  if (!r || (!r.row && !r.kpi)) return false;
  var patched = false;
  if (S.list && Array.isArray(S.list.drivers) && r.row && r.row.key) {
    var idx = -1;
    for (var i = 0; i < S.list.drivers.length; i++) {
      if (S.list.drivers[i].key === r.row.key) { idx = i; break; }
    }
    if (idx >= 0) S.list.drivers[idx] = r.row;
    else S.list.drivers.push(r.row);
    patched = true;
  }
  if (S.list && r.kpi) { S.list.kpi = r.kpi; patched = true; }
  if (r.driver && r.driver.ok && r.driver.profile) cacheDetail(r.driver);
  else if (r.row && r.row.key) dropDetailCache(r.row.key);
  if (r.driver && r.driver.ok && S.drawer && S.drawer.profile && r.driver.profile && S.drawer.profile.key === r.driver.profile.key) {
    S.drawer = r.driver;
  } else if (S.drawer && S.drawer._local && r.row && r.row.key && S.drawer.profile.key === r.row.key) {
    S.drawer = detailFromRow(r.row);
  }
  return patched;
}

/* ---------- actions with version conflict ---------- */
function doAction(body, version, okMsg, after) {
  if (version) body.expectedVersion = version;
  var t0 = performance.now();
  return api('POST', '/api/admin/action', body).then(function (r) {
    S.perf.save = Math.round(performance.now() - t0);
    if (r._status === 409 || r.code === 'conflict') { conflictModal(body.key); return r; }
    if (!r.ok) { toast(t('saveFailed') + ' (' + (r.code || r._status) + ')', 'err'); return r; }
    if (r.verified === false) { toast(t('writeVerifyFailed'), 'err'); return r; }
    toast(okMsg || t('saved'), 'ok');
    S.logs = null;
    if (patchListState(r)) {
      route(true);
      if (after) after(r);
      return r;
    }
    return loadList(true).then(function () { route(true); if (after) after(r); return r; });
  });
}
function afterAction(r) {
  if (r._status === 409 || r.code === 'conflict') { conflictModal(); return r; }
  if (!r.ok) { toast(t('saveFailed') + ' (' + (r.code || '') + ')', 'err'); return r; }
  toast(t('saved'), 'ok'); S.logs = null;
  if (patchListState(r)) { route(true); return Promise.resolve(r); }
  return loadList(true).then(function () { route(true); });
}
function conflictModal(key) {
  openModal('<h2>' + esc(t('conflictTitle')) + '</h2><div class="note orange">' + esc(t('conflictMsg')) + '</div><div class="rowbtn"><span class="grow"></span><button id="mCancel">' + esc(t('cancel')) + '</button><button class="primary" id="mRefresh">' + esc(t('refreshNow')) + '</button></div>');
  $('mCancel').onclick = closeModal;
  $('mRefresh').onclick = function () { closeModal(); loadList(true).then(function () { route(true); if (S.drawer && key) openDrawer(key, S.drawerTab); else if (S.drawer) openDrawer(S.drawer.profile.key, S.drawerTab); }); };
}

/* ---------- modal ---------- */
function openModal(html) { $('modalBox').innerHTML = '<div class="modal-shade" id="mShade"><div class="modal-card" role="dialog" aria-modal="true">' + html + '</div></div>'; $('mShade').onclick = function (e) { if (e.target === this) closeModal(); }; }
function closeModal() { $('modalBox').innerHTML = ''; }
function confirmModal(title, html, onOk) {
  openModal('<h2>' + esc(title) + '</h2>' + html + '<div class="rowbtn"><span class="grow"></span><button id="mCancel">' + esc(t('cancel')) + '</button><button class="primary" id="mOk">' + esc(t('confirmChange')) + '</button></div>');
  $('mCancel').onclick = closeModal;
  $('mOk').onclick = function () { $('mOk').disabled = true; Promise.resolve(onOk()).then(function () { closeModal(); }); };
}

/* ---------- Banking ---------- */
function pageBanking() {
  var D = drivers().filter(function (d) { return d.driverId || d.applicantId; });
  var order = { submitted: 0, needInfo: 1, rejected: 2, missing: 3, confirmed: 4 };
  D = D.slice().sort(function (a, b) { return order[bankKind(a)] - order[bankKind(b)]; });
  var DB = D; D = D.slice(S.pg * S.size, S.pg * S.size + S.size);
  $('page').innerHTML = head(t('bankTitle'), t('bankNote')) + '<div class="panel"><div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('bankStatus')) + '</th><th>' + esc(t('w9')) + '</th><th>' + esc(t('financeDecision')) + '</th><th></th></tr></thead><tbody>' +
    D.map(function (d) { return '<tr class="clickable" data-key="' + esc(d.key) + '" data-tab="banking"><td>' + driverCell(d) + '</td><td>' + esc(d.phone) + '</td><td>' + bankPill(d) + '</td><td>' + esc(d.w9 ? t('yes') : t('no')) + '</td><td>' + esc(d.finance || t('none')) + (d.financeReason ? ' <small>' + esc(d.financeReason) + '</small>' : '') + '</td><td><button class="link" data-view="' + esc(d.key) + '" data-tab="banking">' + esc(t('view')) + '</button></td></tr>'; }).join('') + '</tbody></table>' + pager(DB.length, pageBanking) + '</div>';
  bindPager(pageBanking);
}

/* ---------- Phase D/E read-only ---------- */
function isActiveStatus(d) { return /^active$/i.test(String((d && d.accountStatus) || '').trim()); }
function onbApproved(d) { return isActiveStatus(d) || /^submitted/i.test(String((d && d.onboarding) || '').trim()); }
function onbReviewPill(d) {
  if (onbApproved(d)) return '<span class="pill green">' + esc(t('onbApproved')) + '</span>' + (d.onboarding ? '<small>' + esc(d.onboarding) + '</small>' : '');
  var s = String(d.onboarding || '');
  return '<span class="pill ' + (s ? 'orange' : 'gray') + '">' + esc(s || t('onbPending')) + '</span>';
}
function pagePhase(kind) {
  var D = drivers();
  var title = { onboarding: 'navOnboarding', weekly: 'navWeekly', qualification: 'navQualification', payments: 'navPayments', noshow: 'navNoshow' }[kind];
  var banner = '<div class="note orange">' + esc(t(kind === 'noshow' ? 'noshowNA' : 'phaseDE')) + '</div>';
  if (kind === 'noshow') { $('page').innerHTML = head(t(title)) + banner; return; }
  var cols = { onboarding: t('colOnboarding'), weekly: t('colWeekly'), qualification: t('examStatus'), payments: t('bankStatus') }[kind];
  var cell = {
    onboarding: function (d) { return onbReviewPill(d) + (d.onboardingAt ? '<small>' + fmtTime(d.onboardingAt) + '</small>' : ''); },
    weekly: function (d) { return weeklyPill(d) + (d.weeklyLast ? '<small>' + fmtTime(d.weeklyLast) + '</small>' : ''); },
    qualification: function (d) { var s = d.exam || ''; return '<span class="pill ' + (s === 'passed' ? 'green' : s === 'failed' ? 'red' : 'gray') + '">' + esc(s || t('none')) + '</span>' + (d.examScore ? ' ' + esc(d.examScore) : '') + (d.examDue ? '<small>' + esc(d.examDue) + '</small>' : ''); },
    payments: function (d) { return bankPill(d); }
  }[kind];
  var summary = '';
  if (kind === 'weekly') summary = '<div class="cards four">' + dashCard('drivers', 'wkSubmitted', D.filter(function (d) { return d.weeklyThisWeek; }).length, 'check', 'green') + dashCard('drivers', 'wkMissing', D.filter(function (d) { return !d.weeklyThisWeek; }).length, 'calendar', 'gray') + '</div>';
  if (kind === 'onboarding') {
    var appr = D.filter(onbApproved).length;
    summary = '<div class="cards four">' + dashCard('drivers', 'onbApprovedCard', appr, 'check', 'green') + dashCard('drivers', 'onbPendingCard', D.length - appr, 'clock', 'orange') + '</div>' +
      '<div class="panel"><div class="tool"><div class="tabs">' + [['pending', 'onbPendingCard'], ['approved', 'onbApprovedCard'], ['all', 'allRows']].map(function (x) { return '<button class="' + ((S.onbView || 'pending') === x[0] ? 'current' : '') + '" data-onbview="' + x[0] + '">' + esc(t(x[1])) + '</button>'; }).join('') + '</div></div></div>';
    var v = S.onbView || 'pending';
    D = D.filter(function (d) { return v === 'all' ? true : v === 'approved' ? onbApproved(d) : !onbApproved(d); });
    D = D.slice().sort(function (a, b) { return (onbApproved(a) ? 1 : 0) - (onbApproved(b) ? 1 : 0) || String(a.name || '').localeCompare(String(b.name || '')); });
  }
  if (kind === 'qualification') summary = '<div class="cards four">' + dashCard('drivers', 'stepExam', D.filter(function (d) { return d.exam === 'passed'; }).length, 'qualification', 'green') + dashCard('drivers', 'kpiTotal', D.length, 'drivers', 'blue') + '</div>';
  $('page').innerHTML = head(t(title)) + banner + summary + '<div class="panel"><div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('colAccount')) + '</th><th>' + esc(cols) + '</th><th></th></tr></thead><tbody>' +
    D.map(function (d) { return '<tr class="clickable" data-key="' + esc(d.key) + '" data-tab="' + (kind === 'payments' ? 'payments' : (kind === 'onboarding' || isProd() ? 'overview' : 'progress')) + '"><td>' + driverCell(d) + '</td><td>' + esc(d.phone) + '</td><td>' + acctPill(d.accountStatus) + '</td><td>' + cell(d) + '</td><td><button class="link" data-view="' + esc(d.key) + '" data-tab="' + (kind === 'payments' ? 'payments' : (kind === 'onboarding' || isProd() ? 'overview' : 'progress')) + '">' + esc(t('view')) + '</button></td></tr>'; }).join('') + '</tbody></table></div></div>';
}

/* ---------- Activity Logs ---------- */
function pageLogs(force) {
  if (!S.logs || force) $('page').innerHTML = head(t('logsTitle')) + '<div class="panel"><div class="empty">' + esc(t('loading')) + '</div></div>';
  (S.logs && !force ? Promise.resolve(S.logs) : api('GET', '/api/admin/audit?limit=500' + (force ? '&fresh=1' : '')).then(function (r) { S.logs = r; return r; })).then(function (r) {
    if (S.page !== 'logs') return;
    var E = (r && r.entries) || [];
    var actors = uniq(E.map(function (e) { return e.actor; })), acts = uniq(E.map(function (e) { return e.action; })), res = uniq(E.map(function (e) { return e.result; }));
    $('page').innerHTML = head(t('logsTitle')) + '<div class="panel"><div class="tool"><div class="search">' + icon('search') + '<input id="lq" placeholder="' + esc(t('logSearchPh')) + '" value="' + esc(S.logF.q) + '"></div>' +
      rawSel('lActor', S.logF.actor, actors, 'allAdmins') + rawSel('lAction', S.logF.action, acts, 'allActions') + rawSel('lResult', S.logF.result, res, 'allResults') + '<span class="grow"></span><small id="lcnt"></small></div><div id="lOut"></div></div>';
    renderLogs(E);
    $('lq').oninput = function () { S.logF.q = this.value; renderLogs(E); };
    $('lActor').onchange = function () { S.logF.actor = this.value; renderLogs(E); };
    $('lAction').onchange = function () { S.logF.action = this.value; renderLogs(E); };
    $('lResult').onchange = function () { S.logF.result = this.value; renderLogs(E); };
  });
}
function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }).sort(); }
function rawSel(id, val, opts, allKey) { return '<select id="' + id + '"><option value="">' + esc(t(allKey)) + '</option>' + opts.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; }
function renderLogs(E) {
  var f = S.logF, q = f.q.toLowerCase();
  var rows = E.filter(function (e) { return (!f.actor || e.actor === f.actor) && (!f.action || e.action === f.action) && (!f.result || e.result === f.result) && (!q || [e.actor, e.key, e.action, e.field, e.from, e.to, e.reason].join(' ').toLowerCase().indexOf(q) >= 0); });
  $('lcnt').textContent = t('total', { n: rows.length });
  $('lOut').innerHTML = (rows.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('when')) + '</th><th>' + esc(t('who')) + '</th><th>' + esc(t('target')) + '</th><th>' + esc(t('action')) + '</th><th>' + esc(t('field')) + '</th><th>' + esc(t('fromTo')) + '</th><th>' + esc(t('reason')) + '</th><th>' + esc(t('result')) + '</th></tr></thead><tbody>' +
    rows.slice(0, 300).map(function (e) { return '<tr' + (e.key ? ' class="clickable" data-key="' + esc(e.key) + '" data-tab="history"' : '') + '><td>' + fmtTime(e.at) + '</td><td>' + esc(e.actor) + '</td><td>' + esc(e.key) + '</td><td>' + esc(e.action) + '</td><td>' + esc(e.field) + '</td><td class="wrap-cell">' + esc(e.from || t('none')) + ' → ' + esc(e.to || t('none')) + '</td><td class="wrap-cell">' + esc(e.reason || '') + '</td><td><span class="pill ' + (e.result === 'ok' ? 'green' : 'red') + '">' + esc(e.result || '') + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noRows')) + '</div>');
}

/* ---------- Data Sync ---------- */
var MOD_LABEL = { master: 'Master Database', account: 'Account', weekly: 'Weekly Schedule', banking: 'Banking', payment: 'Payment' };
function pageSync(force) {
  if (!S.sync || force) $('page').innerHTML = head(t('syncTitle')) + '<div class="panel"><div class="empty">' + esc(t('loading')) + '</div></div>';
  (S.sync && !force ? Promise.resolve(S.sync) : api('GET', '/api/admin/sync' + (force ? '?fresh=1' : '')).then(function (r) { S.sync = r; return r; })).then(function (r) {
    if (S.page !== 'sync') return;
    S.sync = r;
    var mods = (r && r.modules) || [];
    var order = ['master', 'account', 'weekly', 'banking', 'payment', 'onboarding', 'link'];
    mods = mods.filter(function (m) { return !(isProd() && m.module === 'weekly'); }).slice().sort(function (a, b) { return order.indexOf(a.module) - order.indexOf(b.module); });
    $('page').innerHTML = head(t('syncTitle'), '', '<button class="primary" id="syncAll">' + icon('sync') + esc(t('refreshAll')) + '</button>') +
      '<div class="panel mb"><div class="scroll"><table><thead><tr><th>' + esc(t('module')) + '</th><th>' + esc(t('lastSync')) + '</th><th>' + esc(t('status')) + '</th><th>' + esc(t('unmatched')) + '</th><th>' + esc(t('lastRead')) + '</th><th>' + esc(t('lastWrite')) + '</th><th>' + esc(t('rows')) + '</th><th>' + esc(t('errorDetail')) + '</th></tr></thead><tbody>' +
      mods.map(function (m) {
        var st = m.status === 'connected' ? ['🟢 ' + t('connected'), 'green'] : m.status === 'error' ? ['🔴 ' + t('error'), 'red'] : ['⚪ ' + t('notConnected'), 'gray'];
        var last = [m.lastRead, m.lastWrite].filter(Boolean).sort().pop();
        return '<tr><td><b>' + esc(MOD_LABEL[m.module] || m.label) + '</b><small>' + esc(m.tab) + '</small></td><td>' + fmtTime(last) + '</td><td><span class="pill ' + st[1] + '">' + esc(st[0]) + '</span></td><td>' + esc(m.unmatched) + '</td><td>' + fmtTime(m.lastRead) + '</td><td>' + fmtTime(m.lastWrite) + '</td><td>' + esc(m.rows) + '</td><td class="wrap-cell">' + esc(m.error || t('none')) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="panel"><div class="tool"><h3>' + esc(t('refreshDriver')) + '</h3><div class="search">' + icon('search') + '<input id="sdKey" list="sdList" placeholder="' + esc(t('driverKeyPh')) + '"></div><datalist id="sdList">' + drivers().map(function (d) { return '<option value="' + esc(d.key) + '">' + esc(d.name) + '</option>'; }).join('') + '</datalist><button id="sdBtn">' + esc(t('refreshDriver')) + '</button><span id="sdOut"></span></div></div>';
    $('syncAll').onclick = function () { $('syncAll').disabled = true; api('POST', '/api/admin/action', { op: 'refresh_overview' }).then(function (x) { if (x.ok) toast(t('refreshed'), 'ok'); else toast(t('saveFailed'), 'err'); S.sync = null; S.logs = null; return loadList(true); }).then(function () { pageSync(true); }); };
    $('sdBtn').onclick = function () { var k = $('sdKey').value.trim(); if (!k) return; api('POST', '/api/admin/action', { op: 'refresh_driver', key: k }).then(function (x) { if (x.ok) { toast(t('refreshed'), 'ok'); $('sdOut').innerHTML = '<span class="pill green">' + esc(x.driver && x.driver.profile ? x.driver.profile.key : k) + ' ✓</span>'; if (!patchListState(x)) loadList(true); } else toast(t('saveFailed') + ' (' + (x.code || '') + ')', 'err'); }); };
  });
}

/* ---------- Settings ---------- */
function pageSettings() {
  var p = S.perf;
  function ms(v, target) { return v === undefined ? t('none') : (v >= 1000 ? (v / 1000).toFixed(2) + ' s' : v + ' ms') + ' / ' + target; }
  $('page').innerHTML = head(t('settingsTitle')) + '<div class="panel pad mb"><h3>' + esc(t('settingsTitle')) + '</h3>' +
    pair(t('signedInAs'), S.adminName) + pair(t('sessionExpires'), fmtTime(S.expiresAt)) + pair(t('apiBase'), API || location.origin) + pair(t('language2'), S.lang === 'zh' ? '中文' : 'English') +
    '<div class="note blue">' + esc(t('roleReserved')) + '</div><div class="note orange">' + esc(t('testEnv')) + '</div>' +
    '<div class="rowbtn"><button id="langSet">' + (S.lang === 'zh' ? 'English' : '中文') + '</button><button id="fullRef">' + esc(t('fullRefresh')) + '</button></div></div>' +
    '<div class="panel pad"><h3>' + esc(t('perfTitle')) + '</h3>' + pair(t('perfFirst'), ms(p.first, '< 3 s')) + pair(t('perfSearch'), ms(p.search, '< 0.3 s')) + pair(t('perfDetail'), ms(p.detail, '< 1 s')) + pair(t('perfSave'), ms(p.save, '< 2 s')) + '</div>';
  $('langSet').onclick = toggleLang;
  $('fullRef').onclick = function () { api('POST', '/api/admin/action', { op: 'refresh_overview' }).then(function (x) { toast(x.ok ? t('refreshed') : t('saveFailed'), x.ok ? 'ok' : 'err'); return loadList(true); }).then(function () { route(true); }); };
}
function pair(a, b) { return '<div class="pair"><span>' + esc(a) + '</span><b>' + esc(b === undefined || b === null || b === '' ? t('none') : b) + '</b></div>'; }

/* ---------- Drawer ---------- */
var DTABS_ALL = [['overview', 'tabOverview'], ['profile', 'tabProfile'], ['login', 'tabLogin'], ['banking', 'tabBanking'], ['progress', 'tabProgress'], ['payments', 'tabPayments'], ['history', 'tabHistory']];
var DTABS = DTABS_ALL;
function detailFromRow(row) {
  return { ok: true, _local: true, version: '', generatedAt: '',
    profile: { key: row.key, driverId: row.driverId || '', applicantId: row.applicantId || '', accountId: row.accountId || '', name: row.name || '',
      phone: row.phone || '', phone10: row.phone10 || '', masterPhone: row.phone || '', loggedIn: !!row.loggedIn, emailFull: row.email || '', station: row.station || 'FAY',
      language: row.language || '', accountStatus: row.accountStatus || '', profileState: row.profileState || '', binding: row.binding || '', pendingClaimId: row.pendingClaimId || '' },
    listRow: row, progress: null, note: null, matching: { sources: [] }, history: [] };
}
function cacheDetail(g) {
  if (!g || !g.ok || !g.profile) return;
  S.detailCache = S.detailCache || {};
  [g.profile.key, g.profile.driverId, g.profile.accountId, g.profile.applicantId].forEach(function (k) { if (k) S.detailCache[k] = g; });
}
function cachedDetail(key) { return (S.detailCache && S.detailCache[key]) || null; }
function dropDetailCache(key) {
  if (!S.detailCache) return;
  var g = S.detailCache[key];
  Object.keys(S.detailCache).forEach(function (k) { if (k === key || (g && S.detailCache[k] === g)) delete S.detailCache[k]; });
}
var DEEP_TABS = ['profile', 'login', 'banking', 'progress', 'payments', 'history'];
function openDrawer(key, tab) {
  S.drawerTab = tab || 'overview';
  S.drawerReqId = (S.drawerReqId || 0) + 1;
  var cached = cachedDetail(key);
  if (cached) { S.drawer = cached; renderDrawer(); return Promise.resolve(cached); }
  var row = findRow(key);
  if (row) {
    S.drawer = detailFromRow(row);
    renderDrawer();
    if (DEEP_TABS.indexOf(S.drawerTab) >= 0) return loadDetail(key, S.drawerTab);
    return Promise.resolve(S.drawer);
  }
  $('modal').innerHTML = '<div class="shade" id="dShade"><section class="drawer" role="dialog" aria-modal="true"><div class="empty">' + esc(t('loading')) + '</div></section></div>';
  $('dShade').onclick = function (e) { if (e.target === this) closeDrawer(); };
  return loadDetail(key, S.drawerTab);
}
function loadDetail(key, tab, force) {
  var t0 = performance.now();
  var cached = !force && cachedDetail(key);
  if (cached) { S.drawer = cached; S.drawerTab = tab || S.drawerTab; renderDrawer(); return Promise.resolve(cached); }
  S.drawerReqId = (S.drawerReqId || 0) + 1;
  var reqId = S.drawerReqId;
  S.detailLoading = key;
  if (S.drawer) renderDrawer();
  return api('GET', '/api/admin/driver?key=' + encodeURIComponent(key) + (force ? '&fresh=1' : '')).then(function (g) {
    if (S.drawerReqId !== reqId) return g;
    S.detailLoading = null;
    S.perf.detail = Math.round(performance.now() - t0);
    if (!g.ok) { if (!S.drawer) closeDrawer(); else renderDrawer(); if (g._status !== 401) toast(t('loadFailed') + ' (' + (g.code || '') + ')', 'err'); return g; }
    cacheDetail(g);
    S.drawer = g; if (tab) S.drawerTab = tab; renderDrawer();
    return g;
  });
}
function closeDrawer() { S.drawerReqId = (S.drawerReqId || 0) + 1; $('modal').innerHTML = ''; S.drawer = null; }
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if ($('modalBox').innerHTML) closeModal(); else if (S.drawer) closeDrawer(); } });
function statusDot(g) { var p = g.profile; if (p.accountStatus === 'Banned' || p.accountStatus === 'Suspended') return 'red'; var k = profileKind(Object.assign({}, p, findRow(p.key) || {})); if (k === 'matched' && p.accountStatus === 'Active') return 'green'; return 'orange'; }
function renderDrawer() {
  var g = S.drawer; if (!g) return; var p = g.profile;
  DTABS = DTABS_ALL.slice();
  if (DTABS.every(function (x) { return x[0] !== S.drawerTab; })) S.drawerTab = 'overview';
  var idLabel = p.driverId || p.applicantId || p.accountId || p.key;
  var body = { overview: dOverview, profile: dProfile, login: dLogin, banking: dBanking, progress: dProgress, payments: dPayments, history: dHistory }[S.drawerTab] || dOverview;
  
  $('modal').innerHTML = '<div class="shade" id="dShade"><section class="drawer" role="dialog" aria-modal="true"><div class="line">' + avatarHtml(p.name, p.key) + '<div class="grow"><h2>' + esc(p.name || t('none')) + ' <span class="dot ' + statusDot(g) + '"></span></h2><small>' + esc(idLabel) + '　·　' + esc((p.station || 'FAY')) + ' Warehouse</small></div><button class="plain" aria-label="' + esc(t('close')) + '" id="dClose">' + icon('close') + '</button></div>' +
    '<div class="tabs">' + DTABS.map(function (x) { return '<button class="' + (S.drawerTab === x[0] ? 'current' : '') + '" data-dtab="' + x[0] + '">' + esc(t(x[1])) + '</button>'; }).join('') + '</div>' +
    '<div id="dBody">' + body(g) + '</div><div class="note gray">' + esc(t('testEnv')) + ' · ' + esc(t('version')) + ' ' + esc(String(g.version || '').slice(0, 8)) + '</div></section></div>';
  $('dShade').onclick = function (e) { if (e.target === this) closeDrawer(); };
  $('dClose').onclick = closeDrawer;
  $('modal').querySelectorAll('[data-dtab]').forEach(function (b) { b.onclick = function () {
    var tab = b.getAttribute('data-dtab'); S.drawerTab = tab;
    if (g._local && DEEP_TABS.indexOf(tab) >= 0) { loadDetail(p.key, tab); return; }
    renderDrawer();
  }; });
  bindDrawer(g);
}
function refreshDrawer(tab) { if (!S.drawer) return; var key = S.drawer.profile.key; dropDetailCache(key); return loadDetail(key, tab || S.drawerTab, true); }
function stepDone(s) { return s.status === 'submitted' || (s.key === 'routerunner' && s.status === 'pending_review'); }
function stepLabel(k) { return t({ onboarding: 'stepOnboarding', routerunner: 'stepRouteRunner', directDeposit: 'stepDeposit', weekly: 'stepWeekly', sopTraining: 'stepSop', qualification: 'stepExam' }[k] || k); }
function stepPill(s) { var d = stepDone(s); return '<span class="pill ' + (d ? 'green' : s.status === 'pending_review' ? 'orange' : s.status === 'deferred' || s.status === 'unavailable' ? 'gray' : 'gray') + '">' + esc(d ? (S.lang === 'zh' ? '已完成' : 'Done') : s.status) + '</span>'; }
function progressHtml(pr) {
  if (!pr) return '<div class="note gray">' + esc(t('none')) + '</div>';
  var pct = pr.total ? Math.round(pr.completed / pr.total * 100) : 0;
  return '<div class="line"><b>' + pr.completed + '/' + pr.total + '</b></div><div class="bar big"><div style="width:' + pct + '%"></div></div><ul class="steps">' + (pr.steps || []).map(function (s) { return '<li><span>' + esc(stepLabel(s.key)) + '</span>' + stepPill(s) + '</li>'; }).join('') + '</ul>';
}
var STATUSES = ['Onboarding', 'Pending Review', 'Active', 'Inactive', 'Suspended', 'Banned'];
function localStatusOptions(cur) {
  var list = STATUSES.slice(); if (cur && list.indexOf(cur) < 0) list.unshift(cur);
  return list.map(function (s) { return '<option' + (s === cur ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
}

function driverPwdBlock(p) {
  if (isProd()) return '';
  var ph = (p.phone10 || p.phone || p.masterPhone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (ph.length !== 10) return '';
  var st = (S.pwdCache && S.pwdCache[ph]) || null;
  var zh = S.lang === 'zh';
  var body = '';
  if (!st || st.loading) {
    body = '<span class="muted">' + (zh ? '正在加载密码状态…' : 'Loading password…') + '</span>';
  } else if (st.error) {
    body = '<span class="muted">' + esc(st.error) + '</span>';
  } else if (!st.hasPassword) {
    body = '<div class="line"><span class="pill gray">' + (zh ? '未设置密码' : 'Not set') + '</span><span class="grow"></span>' +
      '<button class="small primary" id="admPwdEditBtn">' + (zh ? '设置密码' : 'Set Password') + '</button></div>';
  } else {
    var shown = !!st.revealed;
    var disp = shown ? st.password : '••••••••';
    var meta = st.updatedAt ? ('<small class="muted">' + (zh ? '更新于 ' : 'Updated ') + esc(fmtTime(st.updatedAt)) + (st.updatedBy ? ' · ' + esc(st.updatedBy) : '') + '</small>') : '';
    body = '<div class="line" style="gap:6px;flex-wrap:wrap"><code id="admPwdVal" style="font-size:15px;font-weight:700;padding:4px 8px;background:#f2f4f7;border-radius:6px;letter-spacing:' + (shown ? '0.5px' : '2px') + '">' + esc(disp) + '</code>' +
      '<button class="small" id="admPwdToggleBtn">' + (shown ? (zh ? '隐藏' : 'Hide') : (zh ? '显示' : 'Show')) + '</button>' +
      '<button class="small" id="admPwdCopyBtn">' + (zh ? '复制' : 'Copy') + '</button>' +
      '<button class="small primary" id="admPwdEditBtn">' + (zh ? '修改密码' : 'Edit Password') + '</button></div>' + meta;
  }
  return '<div id="admPwdCard" data-phone="' + esc(ph) + '" style="margin:12px 0;padding:12px;border:1px solid #d0d5dd;border-radius:10px;background:#f8fafc">' +
    '<div style="font-weight:700;margin-bottom:6px;color:#172b45">🔐 ' + (zh ? '登录密码（V2.1 司机中心）' : 'Login Password (V2.1 Driver Center)') + '</div>' + body + '</div>';
}
function loadDriverPwd(ph, force) {
  if (!ph || ph.length !== 10) return;
  S.pwdCache = S.pwdCache || {};
  if (!force && S.pwdCache[ph] && !S.pwdCache[ph].loading) return;
  S.pwdCache[ph] = { loading: true };
  api('GET', '/api/admin/driver-password?phone=' + encodeURIComponent(ph)).then(function (r) {
    if (!r || !r.ok) { S.pwdCache[ph] = { error: (r && r.code) || 'load_failed' }; }
    else { S.pwdCache[ph] = { hasPassword: !!r.hasPassword, password: r.password || '', updatedAt: r.updatedAt || '', updatedBy: r.updatedBy || '', revealed: false }; }
    if (S.drawer) renderDrawer();
  });
}
function openAdminPwdModal(ph, hasPwd) {
  var zh = S.lang === 'zh';
  openModal('<h2>' + (hasPwd ? (zh ? '修改司机登录密码' : 'Edit Driver Password') : (zh ? '设置司机登录密码' : 'Set Driver Password')) + '</h2>' +
    '<p class="muted">' + (zh ? '手机号：' : 'Phone: ') + esc(ph) + '</p>' +
    '<div class="form"><label>' + (zh ? '新密码（至少 6 位，司机将用此密码直接登录）' : 'New Password (min 6 chars)') + '</label>' +
    '<input id="admNewPwdInput" type="text" minlength="6" maxlength="64" autocomplete="off" placeholder="' + (zh ? '请输入新密码' : 'Enter new password') + '"></div>' +
    '<div class="rowbtn"><span class="grow"></span><button id="mCancel">' + esc(t('cancel')) + '</button><button class="primary" id="mOk">' + esc(t('confirm')) + '</button></div>');
  $('mCancel').onclick = closeModal;
  $('mOk').onclick = function () {
    var pw = $('admNewPwdInput').value.trim();
    if (pw.length < 6) { toast(zh ? '密码至少 6 位' : 'Password must be at least 6 characters', 'err'); return; }
    $('mOk').disabled = true;
    api('POST', '/api/admin/driver-password', { phone: ph, password: pw }).then(function (r) {
      closeModal();
      if (!r || !r.ok) { toast((r && r.code) || 'save_failed', 'err'); return; }
      toast(zh ? '司机登录密码已更新' : 'Driver password updated');
      loadDriverPwd(ph, true);
    });
  };
}

function dLocalOverview(g) {
  var p = g.profile, row = g.listRow || findRow(p.key) || {};
  var loading = S.detailLoading === p.key;
  return '<div class="line mb"><span class="grow"></span><button class="small" id="loadFullBtn"' + (loading ? ' disabled' : '') + '>' + esc(t('loadFullDetail')) + '</button></div>' +
    '<h3>' + esc(t('accountInfo')) + '</h3>' +
    pair(t('fullName'), p.name) +
    '<div class="pair"><span>' + esc(t('phone')) + (p.loggedIn ? ' <span class="pill green sm">' + esc(t('loggedInBadge')) + '</span>' : '') + '</span><b>' + esc(p.phone || p.masterPhone || t('none')) + ' <button class="small" id="fPhoneBtn">' + esc(t('changePhone')) + '</button></b></div>' +
    pair(t('email'), p.emailFull) +
    driverPwdBlock(p) +
    pair('Station', p.station || 'FAY') +
    '<div class="pair"><span>' + esc(t('colProfile')) + '</span><b>' + profilePill(Object.assign({}, row, p)) + '</b></div>' +
    '<div class="pair"><span>' + esc(t('accountStatus')) + '</span><b><select id="qStatus" style="width:auto;display:inline-block">' + localStatusOptions(p.accountStatus) + '</select> <button class="small" id="qStatusBtn">' + esc(t('setStatusBtn')) + '</button></b></div>' +
    '<h3>' + esc(t('colOnboarding')) + ' · ' + esc(t('colBanking')) + '</h3>' +
    pair(t('colOnboarding'), row.onboarding) +
    '<div class="pair"><span>' + esc(t('colBanking')) + '</span><b>' + bankPill(row) + '</b></div>' +
    (row.finance ? pair(t('financeDecision'), row.finance) : '') +
    '<div class="note gray">' + esc(t('instantOverviewNote')) + '</div>';
}
function dOverview(g) {
  if (g._local) return dLocalOverview(g);
  var p = g.profile, row = findRow(p.key) || {};
  var pm = profileKind(Object.assign({}, row, { profileState: p.profileState, binding: p.binding }));
  var pmText = t({ matched: 'pfMatched', review: 'pfReview', unclaimed: 'pfUnclaimed', applicant: 'pfApplicant', noProfile: 'pfNoProfile', restricted: 'pfRestricted' }[pm]);
  return '<h3>' + esc(t('accountInfo')) + '</h3><div class="form">' +
    '<label>' + esc(t('fullName')) + '</label><input id="fName" value="' + esc(p.name || '') + '"' + (p.driverId ? '' : ' disabled') + '>' +
    '<label>' + esc(t('phone')) + (p.loggedIn ? ' <span class="pill green sm">' + esc(t('loggedInBadge')) + '</span>' : '') + '</label><div class="line"><input id="fPhone" value="' + esc(p.phone || p.masterPhone || '') + '" style="flex:1"><button class="small" id="fPhoneBtn">' + esc(t('changePhone')) + '</button></div>' +
    '<label>' + esc(t('email')) + '</label><input id="fEmail" value="' + esc(p.emailFull || '') + '" placeholder="name@example.test">' +
    '<label>' + esc(t('language')) + '</label><select id="fLang">' + [['', 'langNone'], ['en', 'langEn'], ['es', 'langEs'], ['zh', 'langZh']].map(function (o) { return '<option value="' + o[0] + '"' + ((p.language || '') === o[0] ? ' selected' : '') + '>' + esc(t(o[1])) + '</option>'; }).join('') + '</select>' +
    '<label>' + esc(t('accountStatus')) + '</label><select id="fStatus">' + STATUSES.map(function (s) { return '<option' + (s === p.accountStatus ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
    '<label>' + esc(t('profileMatching')) + '</label><div class="line"><span>' + esc(pmText) + '</span><button class="link" data-dtab-go="profile">' + esc(t('reviewMatch')) + '</button></div></div>' +
    driverPwdBlock(p) +
    '<h3>' + esc(t('onboardingProgress')) + '</h3>' + progressHtml(g.progress) +
    '<h3>' + esc(t('adminNotes')) + '</h3><textarea id="fNote" rows="3" placeholder="' + esc(t('notesPh')) + '">' + esc((g.note && g.note.text) || '') + '</textarea>' +
    (g.note && g.note.updatedAt ? '<small>' + esc(t('noteBy')) + ': ' + esc(g.note.updatedBy) + ' · ' + fmtTime(g.note.updatedAt) + '</small>' : '') +
    '<div class="rowbtn"><button class="primary" id="saveBtn">' + esc(t('saveChanges')) + '</button><button id="histBtn">' + esc(t('viewHistory')) + '</button></div><small>' + esc(t('driverCenterNote')) + '</small>';
}
function saveOverview(g) {
  var p = g.profile, fields = {};
  var name = $('fName').value.trim(), email = $('fEmail').value.trim().toLowerCase(), lang = $('fLang').value, st = $('fStatus').value, note = $('fNote').value;
  if (p.driverId && name && name !== (p.name || '')) fields.fullName = name;
  if (email !== (p.emailFull || '')) fields.email = email;
  if (lang !== (p.language || '')) fields.language = lang;
  var hasFields = Object.keys(fields).length > 0;
  var hasStatus = st !== p.accountStatus;
  var hasNote = note !== ((g.note && g.note.text) || '');
  if (!hasFields && !hasStatus && !hasNote) { toast(t('noChanges')); return; }
  var body = { op: 'update_driver_batch', key: p.key, expectedVersion: g.version };
  if (hasFields) body.fields = fields;
  if (hasStatus) body.status = st;
  if (hasNote) body.note = note;
  var t0 = performance.now();
  $('saveBtn').disabled = true;
  return api('POST', '/api/admin/action', body).then(function (r) {
    S.perf.save = Math.round(performance.now() - t0);
    if (r._status === 409 || r.code === 'conflict') { $('saveBtn').disabled = false; conflictModal(p.key); return; }
    if (!r.ok || r.verified === false) {
      toast(t(r.verified === false ? 'writeVerifyFailed' : 'saveFailed') + ' (' + (r.code || r._status) + ')', 'err');
      $('saveBtn').disabled = false;
      return;
    }
    var chk = r.driver;
    var ok = !!(chk && chk.ok && chk.profile);
    if (ok) {
      if (fields.fullName !== undefined && chk.profile.name !== fields.fullName) ok = false;
      if (fields.email !== undefined && (chk.profile.emailFull || '') !== fields.email) ok = false;
      if (fields.language !== undefined && (chk.profile.language || '') !== fields.language) ok = false;
      if (hasStatus && chk.profile.accountStatus !== st) ok = false;
      if (hasNote && ((chk.note && chk.note.text) || '') !== note) ok = false;
    }
    if (!ok) {
      toast(t('writeVerifyFailed'), 'err');
      $('saveBtn').disabled = false;
      return;
    }
    toast(t('saved'), 'ok');
    S.logs = null;
    S.drawer = chk; cacheDetail(chk);
    if (patchListState(r)) {
      route(true);
      renderDrawer();
    } else {
      return loadList(true).then(function () { route(true); renderDrawer(); });
    }
  });
}
var MATCH_ICON = { green: '🟢', yellow: '🟡', red: '🔴', gray: '⚪' };
var SRC_KEYS = { master: 'srcMaster', ob: 'srcOb', bank: 'srcBank', weekly: 'srcWeekly', payment: 'srcPayment', attendance: 'srcAttendance' };
function matchingHtml(g) {
  var m = g.matching || { sources: [] };
  var order = ['master', 'ob', 'bank', 'weekly', 'payment', 'attendance'];
  var src = (m.sources || []).filter(function (s) { return !(isProd() && s.source === 'weekly'); }).slice().sort(function (a, b) { return order.indexOf(a.source) - order.indexOf(b.source); });
  var tbl = '<div class="scroll"><table><thead><tr><th>' + esc(t('srcCol')) + '</th><th>' + esc(t('nameCol')) + '</th><th>' + esc(t('phoneCol')) + '</th><th>' + esc(t('matchCol')) + '</th></tr></thead><tbody>' +
    src.map(function (s) {
      var nm = s.error === 'prod_weekly_deferred' ? t('prodWeeklyDeferred') : (s.error === 'prod_pay_pending_adaptation' ? t('prodPayPending') : (s.name || s.note || t('none')));
      var extra = s.linkedBy === 'database_phone' ? ' <span class="pill green sm">' + esc(t('dbLinked')) + '</span>' : '';
      return '<tr><td>' + esc(t(SRC_KEYS[s.source] || s.label)) + '</td><td>' + esc(nm) + extra + '</td><td>' + esc(s.phone || t('none')) + '</td><td title="' + esc(s.match) + '">' + (MATCH_ICON[s.match] || '⚪') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  var shared = (m.sharedPhoneWith || []).length ? '<div class="note orange">' + esc(t('sharedWith')) + ': ' + esc(m.sharedPhoneWith.join(', ')) + '</div>' : '';
  var cands = (m.candidates || []);
  var cand = '<h3>' + esc(t('candidates')) + '</h3>' + (cands.length ? '<div class="pick-list">' + cands.map(function (c) { return '<button data-cand="' + esc(c.driverId) + '"><span>' + esc(c.name) + ' · ' + esc(c.driverId) + '</span><small>' + esc(c.similarity) + '%</small></button>'; }).join('') + '</div>' : (m.skippedMatched ? '<div class="line"><small>' + esc(t('candidatesSkipped')) + '</small><button class="small" data-mact="recheck">' + esc(t('scanCandidates')) + '</button></div>' : '<small>' + esc(t('noCandidates')) + '</small>'));
  var claims = ((g.linkProgress && g.linkProgress.claimRequests) || []);
  var reviews = ((g.linkProgress && g.linkProgress.reviewItems) || []);
  var review = '';
  if (g.profile.binding === 'claim_pending' || g.profile.pendingClaimId) review += '<div class="note orange">' + esc(t('claimPending')) + ': ' + esc(g.profile.pendingClaimId || '') + ' ' + esc(g.profile.pendingClaimName || '') + '<div class="rowbtn"><button class="primary small" data-claim="approve">' + esc(t('approveClaim')) + '</button><button class="small danger" data-claim="reject">' + esc(t('rejectClaim')) + '</button></div></div>';
  return tbl + shared +
    '<div class="rowbtn mt"><button class="primary" data-mact="link">' + esc(t('linkProfile')) + '</button><button class="danger" data-mact="unlink">' + esc(t('unlinkProfile')) + '</button><button data-mact="review">' + esc(t('reviewMatch')) + '</button><button data-mact="phone">' + esc(t('changePhone')) + '</button><button data-mact="email">' + esc(t('changeEmail')) + '</button><button data-mact="prev">' + esc(t('viewPrevious')) + '</button><button data-mact="recheck">' + esc(t('recheckMatch')) + '</button></div>' +
    review + cand + '<div class="note gray">' + esc(t('matchRules')) + '</div>';
}
function dProfile(g) { return matchingHtml(g); }
function dLogin(g) { return loginHtml(g); }
function dBanking(g) {
  var b = (g.linkProgress && g.linkProgress.bank) || {};
  return '<h3>' + esc(t('bankTitle')) + '</h3>' + pair(t('bankStatus'), b.status) + pair(t('last4'), b.last4 ? '•••• ' + b.last4 : '') + pair(t('w9'), b.w9 ? t('yes') : t('no')) + pair(t('financeDecision'), b.finance) + (b.financeReason ? pair(t('reason'), b.financeReason) : '') + (b.financeBy ? pair(t('who'), b.financeBy + ' · ' + fmtTime(b.financeAt)) : '') +
    '<div class="note blue">' + esc(t('bankNote')) + '</div><div id="finReasonBox" class="form"><label>' + esc(t('rejectReason')) + '</label><input id="finReason"></div>' +
    '<div class="rowbtn"><button class="primary" id="finOk">' + esc(t('financeApprove')) + '</button><button class="danger" id="finNo">' + esc(t('financeReject')) + '</button></div>';
}
function dProgress(g) {
  var o = g.operational || {};
  return '<h3>' + esc(t('progressTitle')) + '</h3>' + progressHtml(g.progress) +
    pair(t('examStatus'), (o.exam ? (o.exam.status || '') + (o.exam.score ? ' · ' + o.exam.score : '') : '')) + (isProd() ? '' : pair(t('weeklyThis'), o.weekly ? (o.weekly.thisWeek ? t('wkSubmitted') : t('wkMissing')) : '')) +
    pair(t('sop'), o.sop && o.sop.acknowledgedAt ? fmtTime(o.sop.acknowledgedAt) : '') + pair(t('routeRunner'), o.routeRunner ? (o.routeRunner.reviewedAt ? fmtTime(o.routeRunner.reviewedAt) : o.routeRunner.selfConfirmedAt ? fmtTime(o.routeRunner.selfConfirmedAt) : '') : '');
}
function dPayments(g) {
  var p = g.payments || { rows: [] };
  if (!p.connected) return '<div class="note gray">⚪ ' + esc(t(p.reason === 'prod_pay_pending_adaptation' ? 'payPendingAdapt' : 'notConnected')) + '</div>';
  return '<h3>' + esc(t('paymentsTitle')) + '</h3>' + (p.rows.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('period')) + '</th><th>' + esc(t('published')) + '</th><th>' + esc(t('payStatus')) + '</th><th>' + esc(t('delivered')) + '</th></tr></thead><tbody>' + p.rows.map(function (r) { return '<tr><td>' + esc(r.periodStart) + ' – ' + esc(r.periodEnd) + '</td><td>' + esc(r.published) + '</td><td>' + esc(r.status || t('none')) + '</td><td>' + esc(r.delivered) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noPayments')) + '</div>');
}
function historyHtml(h) {
  h = h || [];
  if (!h.length) return '<div class="empty">' + esc(t('noRows')) + '</div>';
  return '<div class="scroll"><table><thead><tr><th>' + esc(t('when')) + '</th><th>' + esc(t('who')) + '</th><th>' + esc(t('action')) + '</th><th>' + esc(t('fromTo')) + '</th></tr></thead><tbody>' + h.map(function (e) {
    return '<tr><td>' + fmtTime(e.at) + '</td><td>' + esc(e.actor) + '</td><td>' + esc(e.action) + (e.field ? '<small>' + esc(e.field) + '</small>' : '') + '</td><td class="wrap-cell">' + esc(e.from || t('none')) + ' → ' + esc(e.to || t('none')) + (e.reason ? '<small>' + esc(e.reason) + '</small>' : '') + '</td></tr>';
  }).join('') + '</tbody></table></div>';
}
function dHistory(g) { return '<h3>' + esc(t('historyTitle')) + '</h3>' + historyHtml(g.history); }

function bindDrawer(g) {
  var body = $('dBody'), key = g.profile.key;
  var go = body.querySelector('[data-dtab-go]'); if (go) go.onclick = function () { S.drawerTab = 'profile'; if (g._local) loadDetail(key, 'profile'); else renderDrawer(); };
  if ($('loadFullBtn')) $('loadFullBtn').onclick = function () { loadDetail(key, 'overview', false); };
  if ($('qStatusBtn')) $('qStatusBtn').onclick = function () {
    var st = $('qStatus').value; if (st === g.profile.accountStatus) { toast(t('noChanges')); return; }
    $('qStatusBtn').disabled = true;
    doAction({ op: 'update_driver_batch', key: key, status: st }, null, t('saved'), function () { afterLocalWrite(key); });
  };
  if ($('saveBtn')) $('saveBtn').onclick = function () { saveOverview(g); };
  if ($('histBtn')) $('histBtn').onclick = function () { S.drawerTab = 'history'; if (g._local) loadDetail(key, 'history'); else renderDrawer(); };
  if ($('fPhoneBtn')) $('fPhoneBtn').onclick = function () { promptPhone(g, function () { afterLocalWrite(key); }); };
  var pwdCard = $('admPwdCard');
  if (pwdCard) {
    var ph = pwdCard.getAttribute('data-phone');
    if (ph && (!S.pwdCache || !S.pwdCache[ph])) loadDriverPwd(ph, false);
    if ($('admPwdToggleBtn')) $('admPwdToggleBtn').onclick = function () { S.pwdCache[ph].revealed = !S.pwdCache[ph].revealed; renderDrawer(); };
    if ($('admPwdCopyBtn')) $('admPwdCopyBtn').onclick = function () {
      var val = S.pwdCache && S.pwdCache[ph] && S.pwdCache[ph].password;
      if (val && navigator.clipboard) navigator.clipboard.writeText(val).then(function () { toast(S.lang === 'zh' ? '已复制密码' : 'Password copied'); });
      else if (val) toast(val);
    };
    if ($('admPwdEditBtn')) $('admPwdEditBtn').onclick = function () { openAdminPwdModal(ph, !!(S.pwdCache && S.pwdCache[ph] && S.pwdCache[ph].hasPassword)); };
  }
  if ($('finOk')) $('finOk').onclick = function () { doAction({ op: 'finance_approve', key: key }, g.version, t('saved'), function () { refreshDrawer('banking'); }); };
  if ($('finNo')) $('finNo').onclick = function () { var r = $('finReason').value.trim(); if (!r) { toast(t('rejectReason'), 'err'); return; } doAction({ op: 'finance_reject', key: key, reason: r }, g.version, t('saved'), function () { refreshDrawer('banking'); }); };
  bindLoginButtons(body, g, function () { refreshDrawer('login'); });
  body.querySelectorAll('[data-claim]').forEach(function (b) {
    b.onclick = function () {
      var approve = b.getAttribute('data-claim') === 'approve', tgt = g.profile.pendingClaimId || g.profile.driverId;
      api('POST', '/api/admin/preview', { op: 'link_profile', key: key, driverId: tgt }).then(function (pv) {
        previewModal(approve ? t('approveClaim') : t('rejectClaim'), pv.changes, '', function () {
          return doAction(approve ? { op: 'link_profile', key: key, driverId: tgt, confirm: true } : { op: 'reject_claim', key: key }, g.version, t('saved'), function () { refreshDrawer('profile'); });
        });
      });
    };
  });
  body.querySelectorAll('[data-cand]').forEach(function (b) { b.onclick = function () { startLink(g, b.getAttribute('data-cand')); }; });
  body.querySelectorAll('[data-mact]').forEach(function (b) {
    b.onclick = function () {
      var a = b.getAttribute('data-mact');
      if (a === 'link') startLink(g, g.profile.pendingClaimId || '');
      if (a === 'unlink') startUnlink(g);
      if (a === 'review') { location.hash = '#matching'; closeDrawer(); }
      if (a === 'phone') promptPhone(g, function () { refreshDrawer('profile'); });
      if (a === 'email') emailModal(g);
      if (a === 'prev') { S.drawerTab = 'history'; renderDrawer(); }
      if (a === 'recheck') doAction({ op: 'recheck_match', key: key }, null, t('refreshed'), function (r) { if (r && r.driver && r.driver.ok) { S.drawer = r.driver; S.drawerTab = 'profile'; renderDrawer(); } else refreshDrawer('profile'); });
    };
  });
}
function emailModal(g) {
  openModal('<h2>' + esc(t('changeEmail')) + '</h2><div class="form"><label>' + esc(t('email')) + '</label><input id="emNew" value="' + esc(g.profile.emailFull || '') + '" placeholder="name@example.test"></div><div class="rowbtn"><span class="grow"></span><button id="mCancel">' + esc(t('cancel')) + '</button><button class="primary" id="mOk">' + esc(t('saveChanges')) + '</button></div>');
  $('mCancel').onclick = closeModal;
  $('mOk').onclick = function () { var e = $('emNew').value.trim().toLowerCase(); closeModal(); doAction({ op: 'update_profile', key: g.profile.key, fields: { email: e } }, g.version, t('saved'), function () { refreshDrawer('profile'); }); };
}
function kvObj(o) { return Object.keys(o || {}).map(function (k) { var v = o[k]; if (Array.isArray(v)) v = v.map(function (x) { return typeof x === 'object' ? Object.values(x).join(' / ') : x; }).join('; '); return '<div class="pair"><span>' + esc(k) + '</span><b>' + esc(v === '' || v === undefined ? t('none') : v) + '</b></div>'; }).join(''); }
function previewModal(title, ch, extraHtml, onOk) {
  ch = ch || {};
  var html = '<div class="ba"><div><h3>' + esc(t('before')) + '</h3>' + kvObj(ch.before) + '</div><div><h3>' + esc(t('after')) + '</h3>' + kvObj(ch.after) + '</div></div>' +
    '<h3 style="margin-top:14px">' + esc(t('affected')) + '</h3><ul>' + (ch.affected || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + (ch.otherAccountsOnTarget || []).map(function (h) { return '<li>' + esc(h.accountId) + ' · ' + esc(h.binding) + ' · ' + esc(h.phone) + '</li>'; }).join('') + '</ul>' +
    (extraHtml || '') + '<div class="note gray">' + esc(t('previewOnly')) + '</div>';
  confirmModal(title + ' · ' + t('previewTitle'), html, onOk);
}
function startLink(g, preset) {
  openModal('<h2>' + esc(t('linkProfile')) + '</h2><div class="form" style="grid-template-columns:1fr;gap:6px"><label>' + esc(t('targetId')) + '</label><input id="lkTarget" value="' + esc(preset || '') + '" placeholder="DEL-FAY-0000"><label>' + esc(t('replaceExisting')) + '</label><input type="checkbox" id="lkReplace" style="width:auto;justify-self:start"></div><div class="rowbtn"><span class="grow"></span><button id="mCancel">' + esc(t('cancel')) + '</button><button class="primary" id="mOk">' + esc(t('next')) + ' ›</button></div>');
  $('mCancel').onclick = closeModal;
  $('mOk').onclick = function () {
    var tgt = $('lkTarget').value.trim().toUpperCase(), rep = $('lkReplace').checked; if (!tgt) return;
    api('POST', '/api/admin/preview', { op: 'link_profile', key: g.profile.key, driverId: tgt }).then(function (pv) {
      if (!pv.ok) { closeModal(); toast(t('loadFailed') + ' (' + (pv.code || '') + ')', 'err'); return; }
      previewModal(t('linkProfile'), pv.changes, '', function () {
        return doAction({ op: 'link_profile', key: g.profile.key, driverId: tgt, confirm: true, replace: rep }, pv.version || g.version, t('linked'), function (r) { if (r.revoked !== undefined) toast(t('linked') + ' · ' + t('sessionsRevoked', { n: r.revoked }), 'ok'); openDrawer((r.driver && r.driver.profile.key) || tgt, 'profile'); });
      });
    });
  };
}
function startUnlink(g) {
  api('POST', '/api/admin/preview', { op: 'unlink_profile', key: g.profile.key }).then(function (pv) {
    if (!pv.ok) { toast(t('loadFailed') + ' (' + (pv.code || '') + ')', 'err'); return; }
    previewModal(t('unlinkProfile'), pv.changes, '', function () {
      return doAction({ op: 'unlink_profile', key: g.profile.key, confirm: true }, pv.version || g.version, t('unlinked'), function (r) { if (r.revoked !== undefined) toast(t('unlinked') + ' · ' + t('sessionsRevoked', { n: r.revoked }), 'ok'); openDrawer((r.driver && r.driver.profile.key) || g.profile.accountId, 'profile'); });
    });
  });
}

/* ---------- boot ---------- */
applyLang();
if (S.token) {
  api('GET', '/api/admin/me').then(function (r) { if (r.ok) { S.adminName = r.adminName || S.adminName; S.expiresAt = r.expiresAt || S.expiresAt; showApp(); } else if (r._status !== 401) showLogin(t('loadFailed')); });
} else showLogin();
window.DEL_ADMIN_DEBUG = { state: S };

/* ==================== v232 admin upgrades ==================== */
(function () {
  var zh = function () { return S.lang === 'zh'; };
  var L = function (z, e) { return zh() ? z : e; };
  var style = document.createElement('style');
  style.textContent = '.v232-act{border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;font-size:13px;margin-left:6px;white-space:nowrap}' +
    '.v232-act.on{background:#0f9d6e;color:#fff}.v232-act.on:hover{background:#0b7d58}' +
    '.v232-act.off{background:#fff;color:#b42318;border:1px solid #f0b4ae}.v232-act.off:hover{background:#fff1f0}' +
    '.v232-act[disabled]{opacity:.6;cursor:wait}.v232-hdr{margin-left:auto;display:flex;gap:6px;align-items:center}' +
    '.v232-bank{cursor:pointer;text-decoration:underline dotted}.v232-mini{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#1b4d8f;margin:0 0 8px}';
  document.head.appendChild(style);

  /* ---- list cache in localStorage: paint instantly ---- */
  var LS_LIST = 'dac_v232_list', LS_DETAIL = 'dac_v232_detail_';
  function lsGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var _loadList = loadList;
  loadList = function (force) {
    return _loadList(force).then(function (r) { if (r && r.ok) lsSet(LS_LIST, { at: Date.now(), list: r }); return r; });
  };
  var _showApp = showApp;
  showApp = function () {
    var cached = lsGet(LS_LIST);
    if (!S.list && cached && cached.list && cached.list.ok && Date.now() - cached.at < 7 * 86400e3) {
      $('loginView').hidden = true; $('appView').hidden = false; $('side').hidden = false;
      S.list = cached.list; S.listFromLocal = true;
      $('sideAdminName').textContent = S.adminName || 'admin';
      $('sideAvatar').textContent = (S.adminName || 'A').slice(0, 2).toUpperCase();
      $('sideAdminRole').textContent = t('fullAdmin');
      renderNav();
      route();
      var t0 = performance.now();
      _loadList(false).then(function () { S.perf.first = Math.round(performance.now() - t0); S.listFromLocal = false; if (S.list) route(true); if (S.drawer && S.drawer._local) { /* keep */ } });
      return;
    }
    if (!S.list) {
      $('loginView').hidden = true; $('appView').hidden = false; $('side').hidden = false;
      renderNav();
      $('page').innerHTML = '<div class="panel"><div class="spin-bar"><span class="spinner"></span><span>' + esc(L('正在加载司机数据…', 'Loading drivers…')) + '</span></div></div>';
    }
    return _showApp();
  };

  /* ---- detail cache in localStorage; never block tabs behind a spinner ---- */
  S.detailCache = S.detailCache || {};
  function lsDetailGet(key) { var v = lsGet(LS_DETAIL + key); return v && v.g && v.g.ok && Date.now() - v.at < 7 * 86400e3 ? v.g : null; }
  var _cacheDetail = cacheDetail;
  cacheDetail = function (g) {
    _cacheDetail(g);
    if (g && g.ok && g.profile) { var c = { at: Date.now(), g: g }; [g.profile.key, g.profile.driverId, g.profile.accountId, g.profile.applicantId].forEach(function (k) { if (k) lsSet(LS_DETAIL + k, c); }); }
  };
  var _cachedDetail = cachedDetail;
  cachedDetail = function (key) {
    var m = _cachedDetail(key);
    if (m) return m;
    var l = lsDetailGet(key);
    if (l) { _cacheDetail(l); return l; }
    return null;
  };
  function bgDetail(key) {
    if (S.v232bg === key) return;
    S.v232bg = key;
    var reqId = S.drawerReqId;
    api('GET', '/api/admin/driver?key=' + encodeURIComponent(key)).then(function (g) {
      if (S.v232bg === key) S.v232bg = null;
      if (!g || !g.ok) { S.detailLoading = null; return; }
      cacheDetail(g);
      if (!S.drawer || S.drawerReqId !== reqId) return;
      var p = S.drawer.profile || {};
      if ([p.key, p.driverId, p.accountId, p.applicantId].indexOf(key) < 0 && p.key !== key) return;
      var bodyEl = $('dBody'), top = bodyEl ? bodyEl.scrollTop : 0;
      S.drawer = g; S.detailLoading = null;
      renderDrawer();
      if ($('dBody')) $('dBody').scrollTop = top;
    });
  }
  openDrawer = function (key, tab) {
    S.drawerTab = tab || 'overview';
    S.drawerReqId = (S.drawerReqId || 0) + 1;
    var cached = cachedDetail(key);
    if (cached) {
      S.drawer = cached; renderDrawer();
      bgDetail(key);
      return Promise.resolve(cached);
    }
    var row = findRow(key);
    if (row) {
      S.drawer = detailFromRow(row);
      S.detailLoading = key;
      renderDrawer();
      bgDetail(key);
      return Promise.resolve(S.drawer);
    }
    $('modal').innerHTML = '<div class="shade" id="dShade"><section class="drawer" role="dialog" aria-modal="true"><div class="spin-bar"><span class="spinner"></span><span>' + esc(t('loading')) + '</span></div></section></div>';
    $('dShade').onclick = function (e) { if (e.target === this) closeDrawer(); };
    return loadDetail(key, S.drawerTab);
  };
  var _loadDetail = loadDetail;
  loadDetail = function (key, tab, force) {
    if (!force) {
      var cached = cachedDetail(key);
      if (cached) { S.drawer = cached; if (tab) S.drawerTab = tab; renderDrawer(); bgDetail(key); return Promise.resolve(cached); }
      if (S.drawer) { if (tab) S.drawerTab = tab; S.detailLoading = key; renderDrawer(); bgDetail(key); return Promise.resolve(S.drawer); }
    }
    return _loadDetail(key, tab, force);
  };

  /* ---- bank pill: submitted = green 已提交, clickable ---- */
  bankPill = function (d) {
    var k = bankKind(d);
    var m = { confirmed: [L('已确认', 'Confirmed'), 'green'], submitted: [L('已提交', 'Submitted'), 'green'], missing: [t('bkMissing'), 'gray'], needInfo: [t('bkNeedInfo'), 'orange'], rejected: [t('bkRejected'), 'red'] };
    var click = (k === 'submitted' || k === 'confirmed') && d.key ? ' v232-bank" data-bankview="' + esc(d.key) : '';
    return '<span class="pill ' + m[k][1] + click + '">' + esc(m[k][0]) + '</span>' + (d.bankLast4 ? ' <small>' + esc(d.bankLast4) + '</small>' : '');
  };

  /* ---- activate / inactive buttons ---- */
  function isActive(d) { return /^active$/i.test(String((d && d.accountStatus) || '').trim()); }
  function canToggle(d) { var s = String((d && d.accountStatus) || '').trim(); return !!s && !/^banned$/i.test(s); }
  window.v232Btn = function (d) {
    if (!d || !canToggle(d)) return '';
    if (isActive(d)) return '<button type="button" class="v232-act off" data-v232toggle="inactive" data-key="' + esc(d.key) + '">' + esc(L('停用', 'Set Inactive')) + '</button>';
    return '<button type="button" class="v232-act on" data-v232toggle="active" data-key="' + esc(d.key) + '">' + esc(L('激活', 'Activate')) + '</button>';
  };
  function rowOf(key) { return drivers().find(function (d) { return d.key === key || d.driverId === key || d.applicantId === key || d.accountId === key; }); }
  function toggle(key, to, btn) {
    var d = rowOf(key) || {};
    var nm = d.name || d.phone || key;
    var msg = to === 'active' ? L('确认激活 ' + nm + ' ？', 'Activate ' + nm + '?') : L('确认将 ' + nm + ' 设为停用（Inactive）？', 'Set ' + nm + ' to Inactive?');
    if (!window.confirm(msg)) return;
    if (btn) { btn.disabled = true; btn.textContent = L('处理中…', 'Working…'); }
    api('POST', '/api/admin/action', { op: to === 'active' ? 'v232_activate' : 'v232_deactivate', key: key }).then(function (r) {
      if (!r.ok) { toast(L('操作失败', 'Action failed') + ' (' + (r.code || r._status) + ')', 'err'); if (S.list) route(true); if (S.drawer) renderDrawer(); return; }
      var row = rowOf(key);
      if (row) row.accountStatus = to === 'active' ? 'Active' : 'Inactive';
      if (S.list) lsSet(LS_LIST, { at: Date.now(), list: S.list });
      var det = S.detailCache && S.detailCache[key];
      if (det && det.profile) det.profile.accountStatus = to === 'active' ? 'Active' : 'Inactive';
      if (S.drawer && S.drawer.profile && (S.drawer.profile.key === key)) S.drawer.profile.accountStatus = to === 'active' ? 'Active' : 'Inactive';
      toast(to === 'active' ? L('已激活', 'Activated') : L('已停用', 'Set to Inactive'), 'ok');
      S.logs = null;
      route(true);
      if (S.drawer) renderDrawer();
      loadList(false).then(function () { route(true); if (S.drawer) renderDrawer(); });
    }).catch(function () { toast(L('操作失败', 'Action failed'), 'err'); }).then(function () {
      if (btn && btn.isConnected && btn.disabled) { btn.disabled = false; route(true); }
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-v232toggle]');
    if (b) { e.preventDefault(); e.stopPropagation(); toggle(b.getAttribute('data-key'), b.getAttribute('data-v232toggle'), b); return; }
    var bv = e.target.closest && e.target.closest('[data-bankview]');
    if (bv) { e.preventDefault(); e.stopPropagation(); openDrawer(bv.getAttribute('data-bankview'), 'banking'); }
  }, true);

  function appendAfterView(root) {
    (root || document).querySelectorAll('#page [data-view]').forEach(function (v) {
      if (v.nextSibling && v.nextSibling.classList && v.nextSibling.classList.contains('v232-act')) return;
      var d = rowOf(v.getAttribute('data-view'));
      var html = window.v232Btn(d);
      if (html) v.insertAdjacentHTML('afterend', html);
    });
  }

  /* ---- progress aligned with Driver Center 4 steps ---- */
  function stepDoneDC(s) {
    if (!s) return false;
    if (s.key === 'onboarding') return s.status === 'submitted' || s.status === 'pending_review';
    if (s.key === 'routerunner') return ['submitted', 'pending_review', 'confirmed', 'done'].indexOf(s.status) >= 0;
    if (s.key === 'sopTraining') return !s.sopRetakeRequired && ['submitted', 'done', 'acknowledged', 'completed'].indexOf(s.status) >= 0;
    if (s.key === 'qualification') return s.status === 'submitted' || s.status === 'passed';
    return s.status === 'submitted';
  }
  var STEP_NAMES = { onboarding: ['入职资料', 'Onboarding form'], routerunner: ['下载并注册 APP', 'Download & register app'], sopTraining: ['SOP 培训', 'SOP training'], qualification: ['司机资格测试', 'Qualification test'] };
  function dcSteps(g) {
    var steps = (g && g.progress && g.progress.steps) || null;
    if (!steps) { var row = g && (g.listRow || findRow(g.profile && g.profile.key)); if (row && row.progressSteps) steps = row.progressSteps; }
    if (!steps) return null;
    var by = {}; steps.forEach(function (s) { by[s.key] = s; });
    return ['onboarding', 'routerunner', 'sopTraining', 'qualification'].map(function (k) { return by[k] || { key: k, status: 'not_submitted' }; });
  }
  function dcProgressHtml(g) {
    var arr = dcSteps(g);
    if (!arr && isProd()) {
      var lr = (g && (g.listRow || findRow(g.profile && g.profile.key))) || {};
      var lp = (g && g.linkProgress) || {}, op = (g && g.operational) || {};
      var obOk = /Submitted/.test(String(lr.onboarding || '')) || !!(lp.onboarding && (lp.onboarding.submitted || /Submitted/.test(String(lp.onboarding.status || '') + String(lp.onboarding.masterStatus || ''))));
      var ex = String((op.exam && op.exam.status) || lr.exam || '');
      var exOk = /pass|submit|done|complete/i.test(ex);
      arr = [{ key: 'onboarding', status: obOk ? 'submitted' : 'not_submitted' }, { key: 'routerunner', status: 'not_submitted' }, { key: 'sopTraining', status: 'not_submitted' }, { key: 'qualification', status: exOk ? 'submitted' : 'not_submitted' }];
    }
    if (!arr) return '<div class="v232-mini"><span class="spinner"></span><span>' + esc(L('正在同步入职进度…', 'Syncing onboarding progress…')) + '</span></div>';
    var done = arr.filter(stepDoneDC).length;
    var pct = Math.round(done / 4 * 100);
    return '<div class="line"><b>' + done + ' / 4</b><small>' + esc(L('与司机中心入职进度一致', 'Same as Driver Center onboarding progress')) + '</small></div><div class="bar big"><div style="width:' + pct + '%"></div></div><ul class="steps">' +
      arr.map(function (s, i) { var ok = stepDoneDC(s); return '<li><span>' + (i + 1) + '. ' + esc(L(STEP_NAMES[s.key][0], STEP_NAMES[s.key][1])) + '</span><span class="pill ' + (ok ? 'green' : 'gray') + '">' + esc(ok ? L('已完成', 'Done') : L('未完成', 'Not done')) + '</span></li>'; }).join('') + '</ul>';
  }
  window.v232ProgressHtml = dcProgressHtml;

  var _renderDrawer = renderDrawer;
  renderDrawer = function () {
    var g = S.drawer;
    _renderDrawer();
    if (!g) return;
    var sec = document.querySelector('#modal section.drawer');
    if (!sec) return;
    var head = sec.querySelector('.line');
    var row = rowOf(g.profile.key) || {};
    var st = g.profile.accountStatus || row.accountStatus;
    if (head && !head.querySelector('.v232-hdr')) {
      var btn = window.v232Btn({ key: g.profile.key, accountStatus: st });
      if (btn) head.insertAdjacentHTML('beforeend', '<div class="v232-hdr">' + btn.replace(L('激活', 'Activate'), L('激活司机', 'Activate Driver')) + '</div>');
    }
    var h2 = sec.querySelector('h2');
    if (h2 && (!g.profile.name) && row.name) h2.childNodes[0].nodeValue = row.name + ' ';
    var dBody = $('dBody');
    if (!dBody) return;
    if (g._local && DEEP_TABS.indexOf(S.drawerTab) >= 0) {
      var local = Object.assign({}, g, { _local: false, listRow: g.listRow || row });
      var fn = { profile: dProfile, login: dLogin, banking: dBanking, progress: dProgress, payments: dPayments, history: dHistory }[S.drawerTab];
      var html = '';
      try { html = fn ? fn(local) : ''; } catch (e) { html = ''; }
      var mini = '';
      dBody.innerHTML = mini + html;
      if (S.drawerTab === 'progress') dBody.innerHTML = mini + '<h3>' + esc(t('progressTitle')) + '</h3>' + dcProgressHtml(local);
      bindDrawer(g);
    } else if (S.drawerTab === 'progress' && !g._local) {
      var h3 = dBody.querySelector('h3');
      var old = progressHtml(g.progress);
      dBody.innerHTML = dBody.innerHTML.replace(old, dcProgressHtml(g));
      if (h3 && dBody.innerHTML.indexOf(' / 4') < 0) dBody.insertAdjacentHTML('afterbegin', dcProgressHtml(g));
    }
  };

  /* ---- onboarding queue ---- */
  function submittedish(d) { return /^submitted/i.test(String(d.onboarding || '')) || /Submitted/.test(String(d.bank || '')); }
  var _pagePhase = pagePhase;
  pagePhase = function (kind) {
    if (kind !== 'onboarding') return _pagePhase(kind);
    var all = drivers().filter(function (d) { return d.driverId || d.applicantId; });
    var pend = all.filter(function (d) { return !isActive(d) && !/^(inactive|suspended|banned)$/i.test(String(d.accountStatus || '')); });
    var act = all.filter(isActive);
    var v = S.onbView || 'pending';
    var D = v === 'all' ? all.slice() : v === 'approved' ? act : pend;
    D.sort(function (a, b) { return (submittedish(b) ? 1 : 0) - (submittedish(a) ? 1 : 0) || String(b.onboardingAt || '').localeCompare(String(a.onboardingAt || '')); });
    var summary = '<div class="cards four">' + dashCard('drivers', 'onbPendingCard', pend.length, 'clock', 'orange') + dashCard('drivers', 'onbApprovedCard', act.length, 'check', 'green') + '</div>' +
      '<div class="panel"><div class="tool"><div class="tabs">' + [['pending', L('待激活', 'Pending activation')], ['approved', L('已激活', 'Activated')], ['all', t('allRows')]].map(function (x) { return '<button class="' + (v === x[0] ? 'current' : '') + '" data-onbview="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join('') + '</div></div></div>';
    $('page').innerHTML = head(L('待激活司机', 'Drivers pending activation'), L('已提交入职或银行资料的司机排在前面；点「激活」即可直接激活。', 'Drivers who submitted onboarding or bank info are listed first. Click Activate to activate directly.')) + summary +
      '<div class="panel"><div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('colAccount')) + '</th><th>' + esc(t('colOnboarding')) + '</th><th>' + esc(L('银行与 W-9', 'Banking & W-9')) + '</th><th>' + esc(t('colAction')) + '</th></tr></thead><tbody>' +
      D.map(function (d) {
        var ob = /^submitted/i.test(String(d.onboarding || '')) ? '<span class="pill green">' + esc(L('已提交', 'Submitted')) + '</span>' : '<span class="pill gray">' + esc(L('未提交', 'Not submitted')) + '</span>';
        return '<tr class="clickable" data-key="' + esc(d.key) + '"><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td><td>' + acctPill(d.accountStatus) + '</td><td>' + ob + (d.onboardingAt ? '<small>' + fmtTime(d.onboardingAt) + '</small>' : '') + '</td><td>' + bankPill(d) + '</td><td><button class="link" data-view="' + esc(d.key) + '">' + esc(t('view')) + '</button>' + window.v232Btn(d) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (D.length ? '' : '<div class="empty">' + esc(t('noRows')) + '</div>') + '</div>';
  };

  /* ---- dashboard: pending activation queue ---- */
  var _pageDashboard = pageDashboard;
  pageDashboard = function () {
    _pageDashboard();
    var pend = drivers().filter(function (d) { return (d.driverId || d.applicantId) && !isActive(d) && !/^(inactive|suspended|banned)$/i.test(String(d.accountStatus || '')); });
    pend.sort(function (a, b) { return (submittedish(b) ? 1 : 0) - (submittedish(a) ? 1 : 0) || String(b.onboardingAt || '').localeCompare(String(a.onboardingAt || '')); });
    var html = '<div class="panel v232-dash"><div class="tool"><h3 class="grow">' + esc(L('待激活司机', 'Pending activation')) + ' (' + pend.length + ')</h3><button class="link" data-go="onboarding">' + esc(t('goTo')) + ' ' + esc(L('入职', 'Onboarding')) + '</button></div>' +
      (pend.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(t('colAccount')) + '</th><th>' + esc(t('colOnboarding')) + '</th><th>' + esc(L('银行与 W-9', 'Banking & W-9')) + '</th><th></th></tr></thead><tbody>' +
      pend.slice(0, 15).map(function (d) { return '<tr class="clickable" data-key="' + esc(d.key) + '"><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td><td>' + acctPill(d.accountStatus) + '</td><td>' + esc(d.onboarding || t('none')) + '</td><td>' + bankPill(d) + '</td><td><button class="link" data-view="' + esc(d.key) + '">' + esc(t('view')) + '</button>' + window.v232Btn(d) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(t('noRows')) + '</div>') + '</div>';
    $('page').insertAdjacentHTML('beforeend', html);
    $('page').querySelectorAll('.v232-dash [data-go]').forEach(function (b) { b.onclick = function () { location.hash = '#' + b.getAttribute('data-go'); }; });
  };

  var _route = route;
  route = function (keep) {
    if (!S.list) { $('page').innerHTML = '<div class="panel"><div class="spin-bar"><span class="spinner"></span><span>' + esc(L('正在加载司机数据…', 'Loading drivers…')) + '</span></div></div>'; return; }
    _route(keep);
    if (S.page === 'drivers' || S.page === 'banking' || S.page === 'dashboard') appendAfterView(document);
  };
})();


/* ==================== v232 matching simplification ==================== */
(function () {
  var zh = function () { return S.lang === 'zh'; };
  var L = function (z, e) { return zh() ? z : e; };
  var st = document.createElement('style');
  st.textContent = '.v232-pick{position:relative;min-width:260px}.v232-pick input{width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px}' +
    '.v232-opts{position:absolute;z-index:30;left:0;right:0;top:100%;background:#fff;border:1px solid #dbe3ee;border-radius:8px;box-shadow:0 8px 24px rgba(15,23,42,.12);max-height:240px;overflow:auto;display:none}' +
    '.v232-opts.open{display:block}.v232-opts button{display:block;width:100%;text-align:left;border:0;background:#fff;padding:7px 10px;cursor:pointer;font-size:13px}.v232-opts button:hover{background:#eef5ff}' +
    '.v232-match{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer;white-space:nowrap}.v232-match[disabled]{opacity:.5;cursor:not-allowed}' +
    '.v232-adv{margin-top:12px}.v232-adv summary{cursor:pointer;color:#475569;font-weight:600}.v232-search{width:100%;max-width:420px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:10px;box-sizing:border-box}';
  document.head.appendChild(st);

  function digits(s) { return String(s || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); }
  function targets() { return drivers().filter(function (d) { return /^DEL-/.test(String(d.driverId || '')); }); }
  function targetLabel(d) { return (d.name || '—') + ' · ' + d.driverId + ' · ' + (d.phone || ''); }
  function findTarget(q) {
    q = String(q || '').trim(); if (!q) return null;
    var up = q.toUpperCase();
    var byId = targets().find(function (d) { return String(d.driverId).toUpperCase() === up; });
    if (byId) return byId;
    var dg = digits(q);
    if (dg.length === 10) { var byPh = targets().filter(function (d) { return digits(d.phone10 || d.phone) === dg; }); if (byPh.length === 1) return byPh[0]; }
    var lab = targets().find(function (d) { return targetLabel(d) === q; });
    return lab || null;
  }
  function optionsHtml(q) {
    q = String(q || '').trim().toLowerCase(); var dg = digits(q);
    var list = targets().filter(function (d) {
      if (!q) return true;
      return String(d.name || '').toLowerCase().indexOf(q) >= 0 || String(d.driverId).toLowerCase().indexOf(q) >= 0 || (dg && digits(d.phone10 || d.phone).indexOf(dg) >= 0);
    }).slice(0, 30);
    return list.map(function (d) { return '<button type="button" data-pick="' + esc(d.driverId) + '">' + esc(targetLabel(d)) + '</button>'; }).join('') || '<div style="padding:8px 10px;color:#64748b">' + esc(L('没有找到司机', 'No drivers found')) + '</div>';
  }
  function pickerHtml(id) {
    return '<div class="v232-pick"><input type="text" id="' + esc(id) + '" autocomplete="off" placeholder="' + esc(L('搜索姓名 / 手机号 / DEL 司机号', 'Search name / phone / DEL driver ID')) + '"><div class="v232-opts"></div></div>';
  }
  document.addEventListener('input', function (e) {
    var inp = e.target; if (!inp || inp.tagName !== 'INPUT' || !inp.closest || !inp.closest('.v232-pick')) return;
    var box = inp.closest('.v232-pick').querySelector('.v232-opts'); if (!box) return; box.innerHTML = optionsHtml(inp.value); box.classList.add('open');
    var row = inp.closest('tr'); if (row) { var b = row.querySelector('[data-v232match]'); if (b) b.disabled = !findTarget(inp.value); }
  });
  document.addEventListener('focusin', function (e) {
    var inp = e.target; if (!inp || inp.tagName !== 'INPUT' || !inp.closest || !inp.closest('.v232-pick')) return;
    var box = inp.closest('.v232-pick').querySelector('.v232-opts'); if (!box) return; box.innerHTML = optionsHtml(inp.value); box.classList.add('open');
  });
  document.addEventListener('click', function (e) {
    var pk = e.target.closest && e.target.closest('[data-pick]');
    if (pk) {
      var wrap = pk.closest('.v232-pick'), inp = wrap.querySelector('input');
      var d = targets().find(function (x) { return x.driverId === pk.getAttribute('data-pick'); });
      inp.value = d ? targetLabel(d) : pk.getAttribute('data-pick');
      wrap.querySelector('.v232-opts').classList.remove('open');
      var row = inp.closest('tr'); if (row) { var b = row.querySelector('[data-v232match]'); if (b) b.disabled = false; }
      return;
    }
    if (!(e.target.closest && e.target.closest('.v232-pick'))) document.querySelectorAll('.v232-opts.open').forEach(function (o) { o.classList.remove('open'); });
    var m = e.target.closest && e.target.closest('[data-v232match]');
    if (m) {
      e.preventDefault(); e.stopPropagation();
      var tr = m.closest('tr'), input = tr.querySelector('.v232-pick input');
      var tgt = findTarget(input.value);
      if (!tgt) { toast(L('请先从列表中选择要匹配的司机', 'Pick a driver from the list first'), 'err'); return; }
      var key = m.getAttribute('data-v232match');
      m.disabled = true; m.textContent = L('匹配中…', 'Matching…');
      var t0m = performance.now();
      api('POST', '/api/admin/action', { op: 'link_profile', key: key, driverId: tgt.driverId, confirm: true, replace: false }).then(function (r) {
        S.perf.save = Math.round(performance.now() - t0m);
        if (!r || !r.ok || r._status === 409 || r.code === 'conflict') {
          toast(t('saveFailed') + ' (' + ((r && (r.code || r._status)) || '') + ')', 'err');
          return;
        }
        var row = rowOf(key);
        if (row) { row.binding = 'bound'; row.profileState = 'matched'; row.pendingClaimId = ''; row.linkIssues = (row.linkIssues || []).filter(function (i) { return !/claim|link_review/i.test(String(i)); }); }
        if (S.list && Array.isArray(S.list.reviewLinks)) S.list.reviewLinks = S.list.reviewLinks.filter(function (rl) { return !((rl.candidates || []).indexOf(tgt.driverId) >= 0); });
        if (S.list) lsSet(LS_LIST, { at: Date.now(), list: S.list });
        toast(L('已匹配', 'Matched') + ' → ' + tgt.driverId, 'ok');
        pageMatching();
        loadList(false).then(function () { if ((location.hash || '').indexOf('matching') >= 0) pageMatching(); });
      }).catch(function () { toast(t('saveFailed'), 'err'); }).then(function () {
        if (m && m.isConnected) { m.disabled = false; m.textContent = L('确认匹配', 'Match'); }
      });
    }
  }, true);

  function isWeeklyLink(r) { return /weekly|attendance/i.test(String((r && (r.kind || r.source)) || '')); }
  function nonWeeklyIssues(d) { return (d.linkIssues || []).filter(function (i) { return !/weekly|attendance/i.test(String(i)); }); }

  var _profileKind = profileKind;
  profileKind = function (d) {
    if (d && (d.linkIssues || []).length && !nonWeeklyIssues(d).length && d.loginHealth !== 'needs_review' && d.profileState !== 'pending_review' && d.binding !== 'claim_pending' && !d.reviewCount) {
      return _profileKind(Object.assign({}, d, { linkIssues: [] }));
    }
    return _profileKind(d);
  };

  pageMatching = function () {
    var D = drivers();
    var rows = [];
    var seen = {};
    function add(d, reason, extra) { if (!d || seen[d.key]) return; seen[d.key] = 1; rows.push({ d: d, reason: reason, extra: extra || '' }); }
    D.filter(function (d) { return d.binding === 'claim_pending'; }).forEach(function (d) { add(d, L('待确认认领', 'Claim pending') + (d.pendingClaimId ? ' → ' + d.pendingClaimId : '')); });
    ((S.list && S.list.reviewLinks) || []).filter(function (r) { return !isWeeklyLink(r); }).forEach(function (r) {
      var cand = (r.candidates || [])[0];
      var d = D.find(function (x) { return (r.candidates || []).indexOf(x.driverId) >= 0 || x.key === r.linkKey; });
      if (d) add(d, L('资料关联待确认', 'Link needs review') + (cand ? ' → ' + cand : ''), r.linkKey);
    });
    D.filter(function (d) { var k = profileKind(d); return k === 'unclaimed' || k === 'review' || (d.profileState === 'pending_review'); }).forEach(function (d) {
      add(d, profileKind(d) === 'unclaimed' ? L('未关联司机档案', 'Not linked to a driver profile') : L('档案需要核对', 'Profile needs review'));
    });
    var q = (S.v232mq || '').toLowerCase(), qd = digits(q);
    var shown = rows.filter(function (r) { var d = r.d; return !q || String(d.name || '').toLowerCase().indexOf(q) >= 0 || String(d.key).toLowerCase().indexOf(q) >= 0 || String(d.driverId || '').toLowerCase().indexOf(q) >= 0 || (qd && digits(d.phone10 || d.phone).indexOf(qd) >= 0); });
    $('page').innerHTML = head(L('待匹配司机', 'Drivers needing match'), L('找到司机，选择对应的 DEL 司机号，点「确认匹配」即可。', 'Find the driver, pick the matching DEL driver ID, and click Match.')) +
      '<div class="panel"><div class="tool"><input class="v232-search" id="v232mq" value="' + esc(S.v232mq || '') + '" placeholder="' + esc(L('搜索姓名、手机号或 ID', 'Search name, phone or ID')) + '"><span class="grow"></span><b>' + shown.length + '</b></div>' +
      (shown.length ? '<div class="scroll"><table><thead><tr><th>' + esc(t('colDriver')) + '</th><th>' + esc(t('colPhone')) + '</th><th>' + esc(L('原因', 'Reason')) + '</th><th>' + esc(L('匹配到司机', 'Match to driver')) + '</th><th></th></tr></thead><tbody>' +
      shown.map(function (r, i) {
        var d = r.d;
        return '<tr data-mkey="' + esc(d.key) + '"><td>' + driverCell(d) + '</td><td>' + phoneCell(d) + '</td><td>' + esc(r.reason) + '</td><td>' + pickerHtml('v232pick' + i) + '</td><td><button type="button" class="v232-match" data-v232match="' + esc(d.key) + '" disabled>' + esc(L('确认匹配', 'Match')) + '</button> <button type="button" class="link" data-view="' + esc(d.key) + '" data-tab="profile">' + esc(t('view')) + '</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(L('没有待匹配的司机', 'No drivers need matching')) + '</div>') + '</div>';
    var s = $('v232mq');
    if (s) s.oninput = function () { S.v232mq = this.value; var pos = this.selectionStart; pageMatching(); var n = $('v232mq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } };
  };

  /* Link Profile modal: searchable picker, raw DEL ID / phone still allowed */
  startLink = function (g, preset) {
    var pre = preset ? (targets().find(function (d) { return d.driverId === preset; })) : null;
    openModal('<h2>' + esc(t('linkProfile')) + '</h2><div class="form" style="grid-template-columns:1fr;gap:6px"><label>' + esc(L('目标司机（姓名 / 手机号 / DEL 司机号）', 'Target driver (name / phone / DEL driver ID)')) + '</label>' + pickerHtml('lkSearch') + '<input type="hidden" id="lkTarget" value="' + esc(preset || '') + '"><label>' + esc(t('replaceExisting')) + '</label><input type="checkbox" id="lkReplace"></div><div class="rowbtn"><button id="mCancel">' + esc(t('cancel') || 'Cancel') + '</button><button class="primary" id="mOk">' + esc(t('linkProfile')) + '</button></div>');
    var inp = $('lkSearch'); if (inp) inp.value = pre ? targetLabel(pre) : (preset || '');
    $('mCancel').onclick = closeModal;
    $('mOk').onclick = function () {
      var raw = ($('lkSearch') && $('lkSearch').value.trim()) || '';
      var found = findTarget(raw);
      var tgt = found ? found.driverId : raw.toUpperCase();
      if (!found && /^\d{10,11}$/.test(digits(raw))) { toast(L('该手机号没有唯一对应的司机，请输入 DEL 司机号', 'Phone does not uniquely match a driver; enter the DEL driver ID'), 'err'); return; }
      var rep = $('lkReplace').checked; if (!tgt) return;
      var okBtn = $('mOk'); if (okBtn) { okBtn.disabled = true; okBtn.textContent = L('匹配中…', 'Matching…'); }
      closeModal();
      doAction({ op: 'link_profile', key: g.profile.key, driverId: tgt, confirm: true, replace: rep }, null, t('linked')).catch(function () { toast(t('saveFailed'), 'err'); });
    };
  };

  /* Profile tab: tuck advanced actions */
  function tidyProfile() {
    if (!S.drawer || S.drawerTab !== 'profile') return;
    var body = $('dBody'); if (!body || body.querySelector('.v232-adv')) return;
    var adv = ['unlink', 'review', 'prev', 'recheck'].map(function (a) { return body.querySelector('[data-mact="' + a + '"]'); }).filter(Boolean);
    if (!adv.length) return;
    var det = document.createElement('details'); det.className = 'v232-adv';
    det.innerHTML = '<summary>' + esc(L('高级操作', 'Advanced')) + '</summary><div class="rowbtn mt"></div>';
    adv[0].parentNode.insertBefore(det, adv[0]);
    adv.forEach(function (b) { det.querySelector('.rowbtn').appendChild(b); });
    body.querySelectorAll('tr').forEach(function (tr) { if (/Weekly|每周排班|Attendance|出勤/.test((tr.cells[0] || {}).textContent || '')) tr.parentNode.removeChild(tr); });
  }
  var _rd = renderDrawer;
  renderDrawer = function () { _rd(); tidyProfile(); };

  /* ---- v238: Driver License preview in Profile tab (lazy, admin-auth fetch, blob URLs) ---- */
  var DL_CACHE = {};   // key|side|size -> objectURL
  var DL_PENDING = {};
  window.__dlPerf = window.__dlPerf || [];
  function dlInfo(g) {
    var p = (g && g.profile) || {}, row = findRow(p.key) || (p.driverId && findRow(p.driverId)) || {};
    var dl = (g && g.dl) || null;
    return { front: dl ? !!dl.front : !!row.dlFront, back: dl ? !!dl.back : !!row.dlBack, exp: (dl && dl.exp) || row.dlExp || '' };
  }
  function dlFetch(key, side, size) {
    var ck = key + '|' + side + '|' + size;
    if (DL_CACHE[ck]) return Promise.resolve({ url: DL_CACHE[ck], ms: 0, cached: true });
    if (DL_PENDING[ck]) return DL_PENDING[ck];
    var t0 = performance.now();
    var h = {}; if (S.token) h.Authorization = 'Bearer ' + S.token;
    DL_PENDING[ck] = fetch(API + '/api/admin/dl-photo?key=' + encodeURIComponent(key) + '&side=' + side + '&size=' + size, { headers: h }).then(function (r) {
      if (!r.ok) throw new Error('dl_' + r.status);
      return r.blob();
    }).then(function (b) {
      var url = URL.createObjectURL(b);
      DL_CACHE[ck] = url;
      delete DL_PENDING[ck];
      return { url: url, ms: Math.round(performance.now() - t0), cached: false };
    }).catch(function (e) { delete DL_PENDING[ck]; throw e; });
    return DL_PENDING[ck];
  }
  function dlCardHtml(g) {
    var info = dlInfo(g);
    var zh = S.lang === 'zh';
    var slot = function (side, label) {
      var has = info[side];
      return '<div class="dl-slot" data-dlside="' + side + '" style="flex:1;min-width:0"><div style="font-weight:600;margin-bottom:6px;color:#344054">' + esc(label) + '</div>' +
        (has ? '<div class="dl-box" style="height:150px;border:1px solid #e4e7ec;border-radius:10px;background:linear-gradient(90deg,#f2f4f7,#f9fafb);display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:zoom-in"><span class="muted" style="font-size:12px">' + esc(zh ? '载入中…' : 'Loading…') + '</span></div>'
             : '<div class="dl-box" style="height:150px;border:1px dashed #d0d5dd;border-radius:10px;display:flex;align-items:center;justify-content:center;color:#98a2b3;font-size:13px">' + esc(zh ? '暂无驾照照片' : 'No license photo') + '</div>') + '</div>';
    };
    return '<div class="panel dl-card" id="dlCard" style="margin-top:14px;padding:14px"><div class="line" style="margin-bottom:10px"><h3 style="margin:0">' + esc(zh ? '驾照照片 / Driver License' : 'Driver License') + '</h3><span class="grow"></span>' +
      (info.exp ? '<small class="muted">' + esc((zh ? '驾照到期：' : 'DL exp: ') + info.exp) + '</small>' : '') + '</div>' +
      ((info.front || info.back) ? '<div style="display:flex;gap:12px">' + slot('front', zh ? '正面 Front' : 'Front') + slot('back', zh ? '反面 Back' : 'Back') + '</div>'
        : '<div class="note gray" style="margin:0">' + esc(zh ? '暂无驾照照片' : 'No license photo') + '</div>') + '</div>';
  }
  function dlOpenLarge(key, side) {
    var zh = S.lang === 'zh';
    var box = document.createElement('div');
    box.id = 'dlZoom';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:9999;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px';
    box.innerHTML = '<div style="color:#fff;font-size:13px">' + esc(zh ? '加载大图…' : 'Loading…') + '</div>';
    box.onclick = function () { box.remove(); };
    document.body.appendChild(box);
    dlFetch(key, side, 'l').then(function (r) {
      if (!document.body.contains(box)) return;
      box.innerHTML = '<img alt="" src="' + r.url + '" style="max-width:94vw;max-height:88vh;border-radius:8px;background:#fff">';
      window.__dlPerf.push({ side: side, size: 'l', ms: r.ms, cached: r.cached });
    }).catch(function () { if (document.body.contains(box)) box.innerHTML = '<div style="color:#fff">' + esc(zh ? '大图加载失败' : 'Failed to load') + '</div>'; });
  }
  function dlMount() {
    if (!S.drawer || S.drawerTab !== 'profile') return;
    var body = $('dBody'); if (!body || body.querySelector('#dlCard')) return;
    var g = S.drawer, p = g.profile || {};
    var key = p.key;
    body.insertAdjacentHTML('beforeend', dlCardHtml(g));
    var info = dlInfo(g);
    ['front', 'back'].forEach(function (side) {
      if (!info[side]) return;
      var slotEl = body.querySelector('.dl-slot[data-dlside="' + side + '"] .dl-box');
      if (!slotEl) return;
      dlFetch(key, side, 't').then(function (r) {
        if (!document.body.contains(slotEl)) return;
        var img = new Image();
        img.alt = '';
        img.style.cssText = 'max-width:100%;max-height:150px;object-fit:contain;display:block';
        img.onload = function () { window.__dlPerf.push({ side: side, size: 't', ms: r.ms, cached: r.cached, w: img.naturalWidth }); };
        img.src = r.url;
        slotEl.innerHTML = '';
        slotEl.appendChild(img);
        slotEl.onclick = function (e) { e.stopPropagation(); dlOpenLarge(key, side); };
      }).catch(function () { if (document.body.contains(slotEl)) slotEl.innerHTML = '<span class="muted" style="font-size:12px">' + esc(S.lang === 'zh' ? '照片暂不可用' : 'Photo unavailable') + '</span>'; });
    });
  }
  var _rdDl = renderDrawer;
  renderDrawer = function () { _rdDl(); dlMount(); };
  var _closeDl = closeDrawer;
  closeDrawer = function () { _closeDl(); var z = document.getElementById('dlZoom'); if (z) z.remove(); };
})();

})();

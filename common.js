// ==================== HSLC LEARNING HUB — PRO STUDENT CORE (common.js) ====================
const DB_URL = 'https://saidul-89666-default-rtdb.firebaseio.com';

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

async function rtdbGet(path) {
  const res = await fetchWithTimeout(`${DB_URL}/${path}.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function rtdbPut(path, data) {
  const res = await fetchWithTimeout(`${DB_URL}/${path}.json`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function rtdbPatch(path, data) {
  const res = await fetchWithTimeout(`${DB_URL}/${path}.json`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function rtdbPost(path, data) {
  const res = await fetchWithTimeout(`${DB_URL}/${path}.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function rtdbDelete(path) {
  const res = await fetchWithTimeout(`${DB_URL}/${path}.json`, { method: 'DELETE' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// ==================== ANDROID BACK BUTTON (HISTORY STACK) ====================
const _backHandlers = [];
function pushOverlayHistory(key, onBack) {
  if (_backHandlers.some(h => h.key === key)) return;
  _backHandlers.push({ key, onBack });
  try { history.pushState({ hslcOverlay: key }, ''); } catch {}
}
function removeOverlayHistory(key) {
  const idx = _backHandlers.findIndex(h => h.key === key);
  if (idx >= 0) _backHandlers.splice(idx, 1);
}
window.addEventListener('popstate', () => {
  if (_backHandlers.length > 0) {
    const top = _backHandlers.pop();
    if (top && typeof top.onBack === 'function') top.onBack();
  }
});

// ==================== STORAGE & FORMAT HELPERS ====================
function lsGet(k, fallback) {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

function getOrCreateDeviceId() {
  let id = lsGet('hslc_device_id', null);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    lsSet('hslc_device_id', id);
  }
  return id;
}

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escJs(str) {
  return esc(String(str == null ? '' : str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r|\n/g, ' '));
}
function getFirstLetter(name) {
  const cleaned = String(name || '').trim();
  const match = cleaned.match(/[A-Za-z0-9]/);
  return (match ? match[0] : (cleaned.charAt(0) || 'S')).toUpperCase();
}
function normalizePhone(raw) {
  let digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}
function fmtDateShort(ts) {
  if (!ts) return '';
  try { return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; }
}
function fmtChatTime(ts) {
  if (!ts) return '';
  try { return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }); } catch { return ''; }
}
function hapticTap(ms = 12) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch {} }

// ==================== SHARED APP STATE ====================
window.HSLC = {
  deviceId: getOrCreateDeviceId(),
  identity: lsGet('hslc_student_identity', null),
  localResults: lsGet('hslc_local_results', []),
  localLikes: lsGet('hslc_local_likes', {}),
  bookmarks: lsGet('hslc_bookmarks', []), // [{ type: 'video'|'ebook', id, title, subject, href }]
  streak: lsGet('hslc_streak_data', { count: 1, xp: 10, lastDay: '' }),
  siteConfig: {},
  currentPage: document.body.dataset.page || 'home',
  isReady: false
};

function displayName() {
  return (HSLC.identity && HSLC.identity.fullName && HSLC.identity.fullName.trim()) ? HSLC.identity.fullName.trim() : 'Student';
}
function displayPhone() {
  return (HSLC.identity && HSLC.identity.phone) ? HSLC.identity.phone : '';
}

function showToast(msg) {
  let el = document.getElementById('toastEl');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toastEl';
    el.className = 'hidden fixed top-20 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl text-center max-w-[90vw]';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

// ==================== #1 DAILY STUDY STREAK & XP ====================
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function updateDailyStreak(bonusXp = 0) {
  const t = todayKey();
  const y = new Date(Date.now() - 86400000);
  const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  let s = HSLC.streak || { count: 0, xp: 0, lastDay: '' };
  if (s.lastDay !== t) {
    s.count = (s.lastDay === yKey) ? (s.count || 0) + 1 : 1;
    s.lastDay = t;
    s.xp = (s.xp || 0) + 10;
  }
  if (bonusXp > 0) s.xp = (s.xp || 0) + bonusXp;
  HSLC.streak = s;
  lsSet('hslc_streak_data', s);
  if (HSLC.identity && HSLC.identity.phone) {
    rtdbPatch('phoneRegistry/' + HSLC.identity.phone, { streak: s.count, xp: s.xp, lastSeen: Date.now() }).catch(() => {});
  }
  const elCount = document.getElementById('homeStreakCount');
  const elXp = document.getElementById('homeXpCount');
  if (elCount) elCount.textContent = s.count;
  if (elXp) elXp.textContent = s.xp;
}
function getStreakBadgeName(count) {
  if (count >= 30) return '🏆 HSLC Legend';
  if (count >= 14) return '⚡ Consistent Scholar';
  if (count >= 7) return '🔥 Weekly Warrior';
  if (count >= 3) return '🌟 Rising Star';
  return '🎯 Beginner';
}

// ==================== #4 BOOKMARKS & WATCH LATER ====================
function isBookmarked(type, id) {
  return (HSLC.bookmarks || []).some(b => b.type === type && b.id === id);
}
function toggleBookmark(type, id, title, subject, href) {
  hapticTap(10);
  const exists = isBookmarked(type, id);
  if (exists) {
    HSLC.bookmarks = HSLC.bookmarks.filter(b => !(b.type === type && b.id === id));
    showToast('Removed from Saved');
  } else {
    HSLC.bookmarks.unshift({ type, id, title: title || 'Saved Item', subject: subject || 'Class 10', href: href || 'index.html', savedAt: Date.now() });
    showToast('Saved for revision ⭐');
  }
  lsSet('hslc_bookmarks', HSLC.bookmarks);
  return !exists;
}
function renderBookmarksListInto(elId) {
  const wrap = document.getElementById(elId);
  if (!wrap) return;
  if (!HSLC.bookmarks.length) {
    wrap.innerHTML = `<div class="text-xs text-slate-500 text-center py-3">No saved videos or eBooks yet. Tap ☆ on any item to save!</div>`;
    return;
  }
  wrap.innerHTML = HSLC.bookmarks.slice(0, 12).map(b => `
    <a href="${esc(b.href)}" class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition">
      <div class="min-w-0">
        <div class="text-xs font-bold truncate">${b.type === 'video' ? '🎬' : '📖'} ${esc(b.title)}</div>
        <div class="text-[10.5px] text-slate-500">${esc(b.subject)}</div>
      </div>
      <span class="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex-shrink-0">→</span>
    </a>
  `).join('');
}

// ==================== UNIVERSAL FIREBASE DATA NORMALIZERS ====================
function extractYouTubeIdGlobal(url) {
  if (!url) return null;
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
function getCloudinaryVideoThumb(url) {
  const s = String(url || '').trim();
  if (s.includes('res.cloudinary.com') && s.includes('/video/upload/')) {
    return s.replace('/video/upload/', '/video/upload/so_1,w_640,c_fill/').replace(/\.(mp4|mov|webm|mkv)(\?.*)?$/i, '.jpg');
  }
  return '';
}
function normalizeVideoRecord(id, v) {
  if (!v || typeof v !== 'object') return null;
  const url = String(v.url || v.videoUrl || v.videoLink || v.link || v.src || '').trim();
  if (!url && !v.title) return null;
  const explicitThumb = String(v.thumbnail || v.thumb || v.thumbUrl || v.poster || v.image || '').trim();
  const ytId = extractYouTubeIdGlobal(url);
  const autoThumb = explicitThumb || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : getCloudinaryVideoThumb(url));
  return {
    id, title: v.title || v.name || 'Untitled Lecture', subject: (v.subject || v.category || 'General').trim(),
    duration: v.duration || 'HD', url, thumbnail: autoThumb, description: v.description || v.desc || v.notes || '',
    educator: v.educator || v.teacher || 'Sabiha Farhin Laskar', createdAt: v.createdAt || v.timestamp || 0
  };
}
function parseAnswerIndex(raw, options) {
  if (typeof raw === 'number' && !Number.isNaN(raw)) return raw;
  const s = String(raw ?? '').trim().toUpperCase();
  if (['0', '1', '2', '3'].includes(s)) return Number(s);
  const letters = { A: 0, B: 1, C: 2, D: 3 };
  if (s in letters) return letters[s];
  if (Array.isArray(options)) {
    const idx = options.findIndex(o => String(o || '').trim().toUpperCase() === s);
    if (idx >= 0) return idx;
  }
  return 0;
}
function normalizeSingleMcq(id, q, fallbackSubject = 'General') {
  if (!q || typeof q !== 'object') return null;
  const question = String(q.question || q.q || q.text || q.prompt || '').trim();
  if (!question) return null;
  let options = [];
  if (Array.isArray(q.options)) options = q.options.map(x => String(x ?? '').trim()).filter(Boolean);
  else if (q.options && typeof q.options === 'object') options = Object.values(q.options).map(x => String(x ?? '').trim()).filter(Boolean);
  else options = [q.a ?? q.optA ?? q.optionA, q.b ?? q.optB ?? q.optionB, q.c ?? q.optC ?? q.optionC, q.d ?? q.optD ?? q.optionD]
    .filter(x => x !== undefined && x !== null && String(x).trim() !== '').map(x => String(x).trim());
  if (options.length < 2) return null;
  const ansRaw = q.answer ?? q.correct ?? q.correctIndex ?? q.correctOption ?? q.ans ?? 0;
  return {
    id, subject: String(q.subject || fallbackSubject || 'General').trim(), question, options,
    answer: parseAnswerIndex(ansRaw, options), explanation: String(q.explanation || q.exp || q.reason || '').trim(), createdAt: q.createdAt || 0
  };
}
function normalizeMcqTree(rawObj) {
  const out = [];
  if (!rawObj || typeof rawObj !== 'object') return out;
  Object.entries(rawObj).forEach(([key, val]) => {
    if (!val || typeof val !== 'object') return;
    const direct = normalizeSingleMcq(key, val, val.subject || 'General');
    if (direct) { out.push(direct); return; }
    const nested = Array.isArray(val.questions) ? val.questions : val;
    const subjLabel = val.subject || val.title || key;
    if (Array.isArray(nested)) nested.forEach((item, idx) => { const m = normalizeSingleMcq(`${key}_${idx}`, item, subjLabel); if (m) out.push(m); });
    else if (nested && typeof nested === 'object') Object.entries(nested).forEach(([subKey, subVal]) => { const m = normalizeSingleMcq(`${key}_${subKey}`, subVal, subjLabel); if (m) out.push(m); });
  });
  return out;
}
async function fetchAllMcqsUniversal() {
  const [m1, m2] = await Promise.all([rtdbGet('mockTests').catch(() => null), rtdbGet('mcqs').catch(() => null)]);
  const seen = new Set(), merged = [];
  [...normalizeMcqTree(m1), ...normalizeMcqTree(m2)].forEach(item => {
    const sig = item.subject.toLowerCase() + '|' + item.question.toLowerCase();
    if (!seen.has(sig)) { seen.add(sig); merged.push(item); }
  });
  return merged;
}

// ==================== #5 UNREAD CHAT BADGE CHECK ====================
async function checkUnreadChatBadge() {
  if (HSLC.currentPage === 'chat') return;
  try {
    const chatObj = await rtdbGet('publicChat').catch(() => null);
    if (!chatObj || typeof chatObj !== 'object') return;
    const lastSeen = Number(lsGet('hslc_chat_last_seen', 0));
    const unread = Object.values(chatObj).filter(m => m && (m.createdAt || 0) > lastSeen).length;
    document.querySelectorAll('.chat-unread-badge').forEach(el => {
      if (unread > 0) {
        el.textContent = unread > 9 ? '9+' : String(unread);
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  } catch {}
}

// ==================== THEME & SCROLL LOCK ====================
function initTheme() { document.documentElement.classList.toggle('dark', lsGet('hslc_theme', 'light') === 'dark'); }
function toggleTheme() { lsSet('hslc_theme', document.documentElement.classList.toggle('dark') ? 'dark' : 'light'); }
function updateBodyScrollLock() {
  if (document.body.classList.contains('wa-page')) return;
  const ids = ['identityGateModal', 'bannedOverlay', 'maintenanceOverlay', 'profileModal', 'ebookReaderModal', 'devPhotoModal', 'groupInfoModal'];
  const anyModalOpen = ids.some(id => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); });
  const ytExpanded = document.getElementById('ytWatchShell') && document.getElementById('ytWatchShell').classList.contains('yt-expanded');
  document.body.style.overflow = (anyModalOpen || ytExpanded) ? 'hidden' : '';
}

// ==================== RED MOVING NOTICE MARQUEE BAR ====================
async function syncTopNoticeTicker() {
  const bar = document.getElementById('topNoticeTickerBar');
  const track = document.getElementById('topNoticeTickerTrack');
  if (!bar || !track) return;
  try {
    const obj = await rtdbGet('notices').catch(() => null);
    const notices = obj && typeof obj === 'object'
      ? Object.values(obj).filter(n => n && n.active !== false)
          .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0))
      : [];
    if (!notices.length) { bar.classList.add('hidden'); return; }
    const itemsHtml = notices.slice(0, 6).map(n => {
      const tag = n.pinned ? '📌 ' : '● ';
      return `<a href="index.html#homeNoticesSection" class="text-[11.5px] font-bold text-white hover:underline">${tag}${esc(n.title)}${n.scheduleText ? ' (' + esc(n.scheduleText) + ')' : ''}</a>`;
    }).join('');
    track.innerHTML = `<span class="inline-flex items-center gap-6 pr-8">${itemsHtml}</span><span class="inline-flex items-center gap-6 pr-8" aria-hidden="true">${itemsHtml}</span>`;
    bar.classList.remove('hidden');
  } catch { bar.classList.add('hidden'); }
}

// ==================== #2 OFFLINE PWA INSTALL PROMPT ====================
let _deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  _deferredInstallPrompt = e;
  const btn = document.getElementById('pwaInstallBanner');
  if (btn) btn.classList.remove('hidden');
});
async function triggerPwaInstall() {
  if (!_deferredInstallPrompt) return;
  _deferredInstallPrompt.prompt();
  await _deferredInstallPrompt.userChoice.catch(() => {});
  _deferredInstallPrompt = null;
  const btn = document.getElementById('pwaInstallBanner');
  if (btn) btn.classList.add('hidden');
}

// ==================== SHARED SHELL INJECTION ====================
function injectSharedShell() {
  const page = HSLC.currentPage;
  if (!document.getElementById('maintenanceOverlay')) {
    document.body.insertAdjacentHTML('afterbegin', `
      <div id="maintenanceOverlay" class="hidden fixed inset-0 z-[115] bg-slate-950 text-white flex items-center justify-center p-6 text-center overflow-y-auto">
        <div class="max-w-md space-y-4 anim-modal">
          <div class="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-3xl">🛠️</div>
          <h2 class="text-2xl font-extrabold font-display">Scheduled Maintenance</h2>
          <p id="maintenanceMsgText" class="text-sm text-slate-300 leading-relaxed">HSLC Learning Hub is being updated. Please check back shortly!</p>
        </div>
      </div>
      <div id="bannedOverlay" class="hidden fixed inset-0 z-[116] bg-slate-950 text-white flex items-center justify-center p-6 text-center overflow-y-auto">
        <div class="max-w-md space-y-4 anim-modal">
          <div class="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center text-3xl">🚫</div>
          <h2 class="text-2xl font-extrabold font-display">Access Restricted</h2>
          <p class="text-sm text-slate-300 leading-relaxed">Your number has been restricted. Please contact Sabiha Farhin Laskar if this is a mistake.</p>
        </div>
      </div>
      <div id="toastEl" class="hidden fixed top-20 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl text-center max-w-[90vw]"></div>
    `);
  }

  if (!document.getElementById('identityGateModal')) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="identityGateModal" class="hidden fixed inset-0 z-[110] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto scroll-panel">
        <div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl anim-modal">
          <div class="flex flex-col items-center text-center space-y-2.5">
            <img src="group-dp.jpg" alt="HSLC Learning Hub" class="w-20 h-20 rounded-full object-cover ring-4 ring-indigo-500/30 shadow-md" />
            <div>
              <h2 class="text-xl font-extrabold font-display text-slate-900 dark:text-white">Welcome to HSLC Learning Hub</h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Enter your Name and Phone Number to continue. No password needed!</p>
            </div>
          </div>
          <form id="identityGateForm" class="space-y-4">
            <div>
              <label for="gateNameInput" class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Student Full Name <span class="text-rose-500">*</span></label>
              <input id="gateNameInput" type="text" required minlength="2" maxlength="50" autocomplete="name" placeholder="e.g. Rahul Das" class="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label for="gatePhoneInput" class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Mobile / WhatsApp Number <span class="text-rose-500">*</span></label>
              <div class="flex items-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus-within:ring-2 focus-within:ring-indigo-500 overflow-hidden">
                <span class="px-3.5 py-3 text-sm font-bold text-slate-500 border-r border-slate-200 dark:border-slate-800">+91</span>
                <input id="gatePhoneInput" type="tel" inputmode="numeric" required minlength="10" maxlength="14" autocomplete="tel" placeholder="10-digit mobile number" class="flex-1 min-w-0 px-3.5 py-3 bg-transparent text-base sm:text-sm font-mono font-semibold focus:outline-none" />
              </div>
              <p class="text-[11px] text-slate-500 mt-1.5">One phone number can only be linked to one name. Same name can be used with different numbers.</p>
            </div>
            <div id="gateErrorBox" class="hidden p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300 leading-relaxed"></div>
            <button type="submit" id="gateSubmitBtn" class="w-full min-h-[48px] py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg transition">Continue to Study Portal →</button>
          </form>
        </div>
      </div>
    `);
    document.getElementById('identityGateForm').addEventListener('submit', handleIdentityGateSubmit);
  }

  if (!document.getElementById('profileModal')) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="profileModal" onclick="if(event.target===this)closeProfileModal()" class="hidden fixed inset-0 z-[95] bg-black/65 flex items-center justify-center p-4 overflow-y-auto scroll-panel">
        <div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl anim-modal max-h-[88vh] overflow-y-auto scroll-panel">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-extrabold font-display">Student Profile</h3>
            <button type="button" onclick="closeProfileModal()" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center justify-center">✕</button>
          </div>
          <div class="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
            <div id="profAvatar" class="student-avatar-circle w-14 h-14 text-2xl">S</div>
            <div class="min-w-0">
              <div id="profNamePreview" class="font-extrabold text-base truncate">Student</div>
              <div id="profPhonePreview" class="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 truncate">+91 —</div>
              <div id="profStreakBadge" class="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">🔥 1-day streak • 10 XP</div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3 text-center">
            <div class="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-500/10">
              <div id="profTestsCount" class="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">0</div>
              <div class="text-[11px] font-semibold text-slate-500">Tests Taken</div>
            </div>
            <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10">
              <div id="profBestPct" class="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">0%</div>
              <div class="text-[11px] font-semibold text-slate-500">Best Score</div>
            </div>
          </div>
          <div class="space-y-2">
            <div class="text-xs font-extrabold uppercase tracking-wider text-slate-400">Saved for Revision ⭐</div>
            <div id="profBookmarksList" class="space-y-1.5 max-h-40 overflow-y-auto scroll-panel"></div>
          </div>
          <form onsubmit="saveSchoolOnly(event)" class="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-800">
            <input id="profInputName" type="text" readonly class="hidden" />
            <input id="profInputPhone" type="text" readonly class="hidden" />
            <div>
              <label class="block text-[11px] font-bold text-slate-500 mb-1">School / Class</label>
              <input id="profInputSchool" type="text" maxlength="60" placeholder="e.g. ASSEB Class 10" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <button type="submit" class="w-full min-h-[44px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm">Save School Info</button>
          </form>
        </div>
      </div>
    `);
  }

  const headerMount = document.getElementById('sharedHeaderMount');
  if (headerMount) {
    const navItems = [
      { id: 'home', href: 'index.html', label: 'Home' },
      { id: 'videos', href: 'videos.html', label: 'Videos' },
      { id: 'ebooks', href: 'ebooks.html', label: 'eBooks' },
      { id: 'mock', href: 'mock.html', label: 'Mock Tests' },
      { id: 'chat', href: 'chat.html', label: 'Group Chat' },
      { id: 'contact', href: 'contact.html', label: 'More' }
    ];
    headerMount.innerHTML = `
      <div id="pwaInstallBanner" class="hidden w-full bg-slate-900 text-white text-[11px] font-bold px-3 py-1.5 flex items-center justify-between gap-2">
        <span class="truncate">📲 Install HSLC Hub as an Android App</span>
        <button type="button" onclick="triggerPwaInstall()" class="px-3 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10.5px] font-extrabold flex-shrink-0">Install</button>
      </div>
      <div id="globalAnnouncementBar" class="hidden w-full bg-indigo-600 text-white text-xs font-semibold">
        <div class="max-w-6xl mx-auto px-3 py-1.5 flex items-center justify-center gap-2 text-center">
          <span class="w-2 h-2 rounded-full bg-white anim-pulse-dot flex-shrink-0"></span>
          <span id="globalAnnouncementText" class="truncate"></span>
        </div>
      </div>
      <header class="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200/80 dark:border-slate-800 w-full overflow-hidden">
        <div class="max-w-6xl mx-auto px-2.5 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <a href="index.html" class="flex items-center gap-2 min-w-0 flex-1 md:flex-none text-left">
            <img src="group-dp.jpg" alt="HSLC Hub" class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover shadow-sm flex-shrink-0 ring-1 ring-slate-200 dark:ring-slate-700" />
            <div class="min-w-0">
              <div id="navAppName" class="font-display font-extrabold text-[13px] sm:text-base tracking-tight truncate leading-tight">HSLC Learning Hub</div>
              <div id="navAppTagline" class="text-[10px] sm:text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate hidden sm:block">ASSEB Class 10 • 2027</div>
            </div>
          </a>
          <nav class="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-full flex-shrink-0">
            ${navItems.map(n => `
              <a href="${n.href}" data-nav="${n.id}" class="relative desk-nav px-3.5 py-1.5 rounded-full text-xs transition ${page === n.id
                ? 'font-bold bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}">${n.label}${n.id === 'chat' ? '<span class="chat-unread-badge hidden ml-1.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-extrabold">0</span>' : ''}</a>
            `).join('')}
          </nav>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" onclick="if(window.onManualRefresh)window.onManualRefresh();else syncSiteConfig(true);" title="Refresh" class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            </button>
            <button type="button" onclick="toggleTheme()" aria-label="Toggle theme" class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
              <svg class="w-4 h-4 hidden dark:block" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>
              <svg class="w-4 h-4 block dark:hidden" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z"/></svg>
            </button>
            <button type="button" onclick="openProfileModal()" class="flex items-center gap-1.5 pl-1 pr-2 sm:pr-3 py-1 rounded-full bg-slate-900 dark:bg-slate-800 text-white border border-slate-800 dark:border-slate-700 shadow-sm">
              <div id="hdrAvatar" class="student-avatar-circle w-6 h-6 sm:w-7 sm:h-7 text-[11px] sm:text-xs">S</div>
              <span id="hdrName" class="text-[11px] sm:text-xs font-bold max-w-[54px] sm:max-w-[92px] truncate text-white">Student</span>
            </button>
          </div>
        </div>
        <!-- RED MOVING NOTICE TICKER BAR -->
        <div id="topNoticeTickerBar" class="hidden notice-ticker-bar">
          <div class="notice-ticker-label">
            <span class="w-2 h-2 rounded-full bg-white anim-pulse-dot"></span>
            <span>Notice</span>
          </div>
          <div class="notice-ticker-viewport">
            <div id="topNoticeTickerTrack" class="notice-ticker-track"></div>
          </div>
        </div>
      </header>
    `;
  }

  const mobNavMount = document.getElementById('sharedMobNavMount');
  if (mobNavMount) {
    const mItems = [
      { id: 'home', href: 'index.html', label: 'Home', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0v-6h6v6"/>' },
      { id: 'videos', href: 'videos.html', label: 'Videos', icon: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9l5 3-5 3V9z" fill="currentColor"/>' },
      { id: 'ebooks', href: 'ebooks.html', label: 'eBooks', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>' },
      { id: 'mock', href: 'mock.html', label: 'Tests', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>' },
      { id: 'chat', href: 'chat.html', label: 'Chat', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>' },
      { id: 'contact', href: 'contact.html', label: 'More', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>' }
    ];
    mobNavMount.innerHTML = `
      <nav class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]">
        <div class="grid grid-cols-6 h-16">
          ${mItems.map(m => `
            <a href="${m.href}" data-mnav="${m.id}" class="mob-nav relative flex flex-col items-center justify-center gap-0.5 text-[10px] min-w-0 ${page === m.id
              ? 'font-extrabold text-indigo-600 dark:text-indigo-400 before:content-[""] before:absolute before:top-0 before:w-8 before:h-0.5 before:rounded-full before:bg-indigo-600 dark:before:bg-indigo-400'
              : 'font-semibold text-slate-500 dark:text-slate-400'}">
              <div class="relative">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${m.icon}</svg>
                ${m.id === 'chat' ? '<span class="chat-unread-badge hidden absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">0</span>' : ''}
              </div>
              <span class="truncate">${m.label}</span>
            </a>
          `).join('')}
        </div>
      </nav>
    `;
  }
}

// ==================== MANDATORY NAME + UNIQUE PHONE GATE ====================
function showIdentityGate() {
  const modal = document.getElementById('identityGateModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  updateBodyScrollLock();
  setTimeout(() => { const inp = document.getElementById('gateNameInput'); if (inp) inp.focus(); }, 80);
}
function hideIdentityGate() {
  const modal = document.getElementById('identityGateModal');
  if (!modal) return;
  modal.classList.add('hidden');
  updateBodyScrollLock();
}
async function handleIdentityGateSubmit(e) {
  e.preventDefault();
  const nameEl = document.getElementById('gateNameInput');
  const phoneEl = document.getElementById('gatePhoneInput');
  const errEl = document.getElementById('gateErrorBox');
  const btn = document.getElementById('gateSubmitBtn');
  const enteredName = nameEl.value.trim().replace(/\s+/g, ' ');
  const phone = normalizePhone(phoneEl.value);
  errEl.classList.add('hidden');
  if (enteredName.length < 2) { errEl.textContent = 'Please enter your full name (at least 2 characters).'; errEl.classList.remove('hidden'); return; }
  if (!/^[0-9]{10}$/.test(phone)) { errEl.textContent = 'Please enter a valid 10-digit mobile number.'; errEl.classList.remove('hidden'); return; }
  btn.disabled = true; btn.textContent = 'Checking number...';
  try {
    const existing = await rtdbGet('phoneRegistry/' + phone).catch(() => null);
    if (existing && existing.name) {
      if (existing.status === 'banned') { errEl.textContent = 'This phone number has been restricted.'; errEl.classList.remove('hidden'); return; }
      if (existing.name.trim().toLowerCase() !== enteredName.toLowerCase()) {
        errEl.textContent = 'This phone number is already registered with another name. One phone number can only be linked to one name — please enter the original name or use your own number.';
        errEl.classList.remove('hidden'); return;
      }
      const identity = { fullName: existing.name.trim(), phone, school: existing.school || 'ASSEB Class 10' };
      HSLC.identity = identity; lsSet('hslc_student_identity', identity);
      rtdbPatch('phoneRegistry/' + phone, { lastSeen: Date.now(), deviceId: HSLC.deviceId }).catch(() => {});
      hideIdentityGate(); updateIdentityUI(); updateDailyStreak(0);
      showToast('Welcome back, ' + identity.fullName + '!');
      if (typeof window.onIdentityReady === 'function') window.onIdentityReady();
    } else {
      const now = Date.now();
      await rtdbPut('phoneRegistry/' + phone, { name: enteredName, phone, school: 'ASSEB Class 10', deviceId: HSLC.deviceId, status: 'active', streak: 1, xp: 10, createdAt: now, lastSeen: now });
      await rtdbPut('users/' + phone, { fullName: enteredName, phone: '+91 ' + phone, username: phone.slice(-4), school: 'ASSEB Class 10', status: 'active', joinedAt: now, lastSeen: now }).catch(() => {});
      HSLC.identity = { fullName: enteredName, phone, school: 'ASSEB Class 10' };
      lsSet('hslc_student_identity', HSLC.identity); try { if (!localStorage.getItem('hslc_reset_ack')) localStorage.setItem('hslc_reset_ack', String(Date.now())); } catch {}
      hideIdentityGate(); updateIdentityUI(); updateDailyStreak(0);
      showToast('Welcome, ' + enteredName + '!');
      if (typeof window.onIdentityReady === 'function') window.onIdentityReady();
    }
  } catch {
    errEl.textContent = 'Could not verify number right now. Check your internet and try again.';
    errEl.classList.remove('hidden');
  } finally { btn.disabled = false; btn.textContent = 'Continue to Study Portal →'; }
}
function forceClearStudentStorage(reasonMsg) {
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('hslc_') && k !== 'hslc_theme') localStorage.removeItem(k);
    });
    localStorage.setItem('hslc_reset_ack', String(Date.now()));
  } catch {}
  HSLC.identity = null;
  HSLC.localResults = [];
  if (typeof showToast === 'function' && reasonMsg) showToast(reasonMsg);
  showIdentityGate();
}
async function verifySavedIdentityInBackground() {
  if (!HSLC.identity || !HSLC.identity.phone || !HSLC.identity.fullName) { showIdentityGate(); return false; }
  updateIdentityUI();
  updateDailyStreak(0);
  try {
    const rec = await rtdbGet('phoneRegistry/' + HSLC.identity.phone);
    // If admin deleted this student from Firebase, force clear & re-login!
    if (rec === null) {
      forceClearStudentStorage('Your account was removed by admin. Please log in again.');
      return false;
    }
    const ack = Number(localStorage.getItem('hslc_reset_ack') || 0);
    const globalReset = Number((HSLC.siteConfig && HSLC.siteConfig.globalResetAt) || 0);
    if ((rec.forceResetAt && Number(rec.forceResetAt) > ack) || (globalReset && globalReset > ack)) {
      forceClearStudentStorage('App storage was reset by admin. Please log in again.');
      return false;
    }
    if (rec.status === 'banned') {
      document.getElementById('bannedOverlay').classList.remove('hidden');
      updateBodyScrollLock();
      return false;
    }
    if (rec.name && rec.name.trim() !== HSLC.identity.fullName) {
      HSLC.identity.fullName = rec.name.trim();
      lsSet('hslc_student_identity', HSLC.identity);
      updateIdentityUI();
    }
  } catch {}
  return true;
}
function updateIdentityUI() {
  const name = displayName(), phone = displayPhone(), letter = getFirstLetter(name);
  const hdrAvatar = document.getElementById('hdrAvatar'), hdrName = document.getElementById('hdrName');
  if (hdrAvatar) hdrAvatar.textContent = letter;
  if (hdrName) hdrName.textContent = name;
  const welcomeLine = document.getElementById('homeWelcomeLine');
  if (welcomeLine) welcomeLine.textContent = `Welcome, ${name}${phone ? ' • +91 ' + phone : ''}`;
  const mockBadge = document.getElementById('mockNameBadge');
  if (mockBadge) mockBadge.textContent = `${name} • +91 ${phone}`;
}
function openProfileModal() {
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  const name = displayName(), phone = displayPhone();
  document.getElementById('profAvatar').textContent = getFirstLetter(name);
  document.getElementById('profNamePreview').textContent = name;
  document.getElementById('profPhonePreview').textContent = phone ? '+91 ' + phone : 'Not set';
  document.getElementById('profStreakBadge').textContent = `🔥 ${HSLC.streak.count || 1}-day streak • ${HSLC.streak.xp || 10} XP • ${getStreakBadgeName(HSLC.streak.count || 1)}`;
  document.getElementById('profInputName').value = name;
  document.getElementById('profInputPhone').value = phone ? '+91 ' + phone : '';
  document.getElementById('profInputSchool').value = (HSLC.identity && HSLC.identity.school) || 'ASSEB Class 10';
  const count = HSLC.localResults.length;
  const best = count ? Math.max(...HSLC.localResults.map(r => r.percent || 0)) : 0;
  document.getElementById('profTestsCount').textContent = count;
  document.getElementById('profBestPct').textContent = best + '%';
  renderBookmarksListInto('profBookmarksList');
  document.getElementById('profileModal').classList.remove('hidden');
  pushOverlayHistory('profile', () => closeProfileModal(true));
  updateBodyScrollLock();
}
function closeProfileModal(fromPop = false) {
  const m = document.getElementById('profileModal');
  if (m) m.classList.add('hidden');
  if (!fromPop) removeOverlayHistory('profile');
  updateBodyScrollLock();
}
function saveSchoolOnly(e) {
  e.preventDefault();
  if (!HSLC.identity) return;
  const school = document.getElementById('profInputSchool').value.trim() || 'ASSEB Class 10';
  HSLC.identity.school = school; lsSet('hslc_student_identity', HSLC.identity);
  if (HSLC.identity.phone) rtdbPatch('phoneRegistry/' + HSLC.identity.phone, { school }).catch(() => {});
  closeProfileModal(); showToast('School info updated!');
  if (typeof window.renderContactProfile === 'function') window.renderContactProfile();
}

async function syncSiteConfig(showMsg = false) {
  try {
    const cfg = await rtdbGet('siteConfig').catch(() => null);
    HSLC.siteConfig = cfg && typeof cfg === 'object' ? cfg : {};
    applySharedSiteConfig();
    if (showMsg) showToast('Synced live settings!');
  } catch { if (showMsg) showToast('Could not sync settings.'); }
}
function applySharedSiteConfig() {
  const c = HSLC.siteConfig || {};
  const navAppName = document.getElementById('navAppName'), navAppTagline = document.getElementById('navAppTagline');
  if (c.appName && navAppName) navAppName.textContent = c.appName;
  if (c.appTagline && navAppTagline) navAppTagline.textContent = c.appTagline;
  const annBar = document.getElementById('globalAnnouncementBar');
  if (annBar) {
    if (c.announcementEnabled && c.announcementText) {
      annBar.classList.remove('hidden');
      document.getElementById('globalAnnouncementText').textContent = c.announcementText;
    } else annBar.classList.add('hidden');
  }
  const maint = document.getElementById('maintenanceOverlay');
  if (maint) {
    maint.classList.toggle('hidden', !c.maintenanceMode);
    if (c.maintenanceMessage) document.getElementById('maintenanceMsgText').textContent = c.maintenanceMessage;
    updateBodyScrollLock();
  }
  const toggleTab = (tabName, enabled) => {
    document.querySelectorAll(`[data-nav="${tabName}"],[data-mnav="${tabName}"],[data-quick="${tabName}"]`).forEach(el => {
      el.classList.toggle('hidden', enabled === false);
    });
  };
  toggleTab('videos', c.enableVideos !== false);
  toggleTab('ebooks', c.enableEbooks !== false);
  toggleTab('mock', c.enableMockTests !== false);
  toggleTab('chat', c.enableChat !== false);
  if (typeof window.onSiteConfigApplied === 'function') window.onSiteConfigApplied(c);
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('profileModal') && !document.getElementById('profileModal').classList.contains('hidden')) closeProfileModal();
});

document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  injectSharedShell();
  // Register Offline PWA Service Worker (#2)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  syncSiteConfig(false);
  syncTopNoticeTicker();
  checkUnreadChatBadge();
  setInterval(syncTopNoticeTicker, 30000);
  setInterval(checkUnreadChatBadge, 15000);
  const ok = await verifySavedIdentityInBackground();
  HSLC.isReady = true;
  if (ok && typeof window.onIdentityReady === 'function') window.onIdentityReady();
});

// ==================== HOME PAGE PRO (home.js) ====================
let homeNotices = [];
let homeVideos = [];

const DEFAULT_PLANNER_ITEMS = [
  { id: 'ss1', subject: 'Social Science', label: 'Partition of Bengal & Swadeshi Movement' },
  { id: 'ss2', subject: 'Social Science', label: 'Rise of Gandhi & Freedom Movement' },
  { id: 'ss3', subject: 'Social Science', label: 'Economic Geography & Resources' },
  { id: 'en1', subject: 'English', label: 'A Letter to God + Comprehension' },
  { id: 'en2', subject: 'English', label: 'Nelson Mandela: Long Walk to Freedom' },
  { id: 'en3', subject: 'English', label: 'Grammar: Tense, Narration & Voice' }
];

window.onSiteConfigApplied = function (c) {
  if (c.heroBadge) document.getElementById('heroBadgeText').textContent = c.heroBadge;
  if (c.heroTitle) document.getElementById('heroTitleText').textContent = c.heroTitle;
  if (c.heroSubtitle) document.getElementById('heroSubtitleText').textContent = c.heroSubtitle;
  document.getElementById('homeNoticesSection').classList.toggle('hidden', c.showNotices === false);
  document.getElementById('homeLatestVideosSection').classList.toggle('hidden', c.showLatestVideos === false);
  document.getElementById('heroChatBtn').classList.toggle('hidden', c.enableChat === false);
  if (c.educatorName) document.getElementById('homeFounderName').textContent = c.educatorName;
  if (c.educatorQualification) document.getElementById('homeFounderQual').textContent = c.educatorQualification;
  if (c.examDate) window._hslcExamDate = c.examDate;
};

// #7 Live Board Exam Countdown Timer
function tickExamCountdown() {
  const targetStr = window._hslcExamDate || '2027-02-10T09:00:00+05:30';
  const target = new Date(targetStr).getTime();
  const diff = Math.max(0, target - Date.now());
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const elD = document.getElementById('cdDays');
  const elH = document.getElementById('cdHours');
  const elM = document.getElementById('cdMins');
  if (elD) elD.textContent = String(d).padStart(2, '0');
  if (elH) elH.textContent = String(h).padStart(2, '0');
  if (elM) elM.textContent = String(m).padStart(2, '0');
}

// #7 Chapter Completion Study Planner
function renderStudyPlanner() {
  const wrap = document.getElementById('studyPlannerList');
  const pctEl = document.getElementById('plannerPctBadge');
  if (!wrap) return;
  const doneMap = lsGet('hslc_study_planner', {});
  const doneCount = DEFAULT_PLANNER_ITEMS.filter(it => doneMap[it.id]).length;
  const pct = Math.round((doneCount / DEFAULT_PLANNER_ITEMS.length) * 100);
  if (pctEl) pctEl.textContent = `${pct}% Done`;
  wrap.innerHTML = DEFAULT_PLANNER_ITEMS.map(it => {
    const checked = !!doneMap[it.id];
    return `
      <button type="button" onclick="togglePlannerItem('${it.id}')" class="w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition ${checked
        ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30'
        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'}">
        <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-extrabold flex-shrink-0 ${checked ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600'}">${checked ? '✓' : ''}</span>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold leading-snug ${checked ? 'line-through text-slate-400' : ''}">${esc(it.label)}</div>
          <div class="text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-400">${esc(it.subject)}</div>
        </div>
      </button>
    `;
  }).join('');
}
function togglePlannerItem(id) {
  hapticTap(8);
  const doneMap = lsGet('hslc_study_planner', {});
  doneMap[id] = !doneMap[id];
  lsSet('hslc_study_planner', doneMap);
  if (doneMap[id]) updateDailyStreak(5);
  renderStudyPlanner();
}

async function loadHomeData(showMsg = false) {
  try {
    const [noticesObj, videosObj, ebooksObj, mcqsList] = await Promise.all([
      rtdbGet('notices').catch(() => null),
      rtdbGet('videos').catch(() => null),
      rtdbGet('ebooks').catch(() => null),
      fetchAllMcqsUniversal().catch(() => [])
    ]);
    homeNotices = noticesObj && typeof noticesObj === 'object'
      ? Object.entries(noticesObj).map(([id, v]) => ({ id, ...v })).filter(n => n && n.active !== false)
          .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0))
      : [];
    homeVideos = videosObj && typeof videosObj === 'object'
      ? Object.entries(videosObj).map(([id, v]) => normalizeVideoRecord(id, v)).filter(Boolean)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      : [];
    document.getElementById('statHomeVideos').textContent = homeVideos.length;
    document.getElementById('statHomeEbooks').textContent = ebooksObj && typeof ebooksObj === 'object' ? Object.keys(ebooksObj).length : 0;
    document.getElementById('statHomeMcqs').textContent = mcqsList.length;
    renderHomeNotices();
    renderHomeVideos();
    if (showMsg) showToast('Synced live content!');
  } catch {
    renderHomeNotices(); renderHomeVideos();
    if (showMsg) showToast('Could not sync. Check internet.');
  }
}

// Modern Education-App Red/Urgent Notice Board
function renderHomeNotices() {
  const wrap = document.getElementById('noticesList');
  document.getElementById('noticeCountBadge').textContent = homeNotices.length ? `${homeNotices.length} Live` : '0 Active';
  if (!homeNotices.length) {
    wrap.innerHTML = `<div class="sm:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-rose-300 dark:border-rose-500/40 text-center text-xs text-slate-500">No active notices right now. Official updates will appear here in real time.</div>`;
    return;
  }
  wrap.innerHTML = homeNotices.map((n, i) => {
    const body = n.body || n.message || '';
    const sched = n.scheduleText || n.scheduleDate || '';
    const isUrgent = n.pinned || n.category === 'Urgent' || n.category === 'Exam';
    return `
      <div class="relative overflow-hidden p-4 rounded-2xl bg-white dark:bg-slate-900 border ${isUrgent ? 'border-rose-300 dark:border-rose-500/50 border-l-4 border-l-rose-600' : 'border-slate-200 dark:border-slate-800 border-l-4 border-l-indigo-600'} shadow-sm space-y-2 anim-card" style="animation-delay:${i * 35}ms">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${isUrgent ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase"><span class="w-1.5 h-1.5 rounded-full bg-white anim-pulse-dot"></span>Notice</span>` : ''}
            <span class="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold">${esc(n.category || 'Update')}</span>
          </div>
          <span class="text-[10.5px] text-slate-400 font-semibold">${fmtDateShort(n.createdAt)}</span>
        </div>
        <h3 class="font-extrabold text-sm leading-snug text-slate-900 dark:text-white">${esc(n.title)}</h3>
        ${body ? `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">${esc(body)}</p>` : ''}
        ${sched ? `<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-[11px] font-bold text-rose-700 dark:text-rose-300">📅 ${esc(sched)}</div>` : ''}
      </div>
    `;
  }).join('');
}

function renderHomeVideos() {
  const el = document.getElementById('homeLatestVideos');
  if (!homeVideos.length) {
    el.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No video lectures uploaded yet.</div>`;
    return;
  }
  el.innerHTML = homeVideos.slice(0, 6).map((v, i) => `
    <a href="videos.html?v=${encodeURIComponent(v.id)}" class="card-interactive block group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:border-indigo-400 anim-card" style="animation-delay:${i * 30}ms">
      <div class="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden">
        ${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="${esc(v.title)}" loading="lazy" onerror="this.remove()" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />` : ''}
        <div class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold">${esc(v.duration || 'HD')}</div>
        <div class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-indigo-600/95 text-white text-[10px] font-bold">${esc(v.subject || 'Class 10')}</div>
      </div>
      <div class="p-3.5 space-y-1">
        <h3 class="font-bold text-sm leading-snug line-clamp-2 group-hover:text-indigo-600 transition">${esc(v.title)}</h3>
        <div class="flex items-center justify-between text-[11px] text-slate-500">
          <span class="truncate">${esc(v.educator || 'Sabiha Farhin Laskar')}</span>
          <span class="flex-shrink-0">${fmtDateShort(v.createdAt)}</span>
        </div>
      </div>
    </a>
  `).join('');
}

window.onManualRefresh = () => { syncSiteConfig(false); loadHomeData(true); };
window.onIdentityReady = () => { updateIdentityUI(); };

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('homeStreakCount').textContent = (HSLC.streak && HSLC.streak.count) || 1;
  document.getElementById('homeXpCount').textContent = (HSLC.streak && HSLC.streak.xp) || 10;
  tickExamCountdown();
  setInterval(tickExamCountdown, 60000);
  renderStudyPlanner();
  loadHomeData(false);
  setInterval(() => loadHomeData(false), 25000);
});

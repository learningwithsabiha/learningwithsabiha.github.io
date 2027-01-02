// ==================== HOME PAGE (home.js) ====================
let homeNotices = [];
let homeVideos = [];

window.onSiteConfigApplied = function (c) {
  if (c.heroBadge) document.getElementById('heroBadgeText').textContent = c.heroBadge;
  if (c.heroTitle) document.getElementById('heroTitleText').textContent = c.heroTitle;
  if (c.heroSubtitle) document.getElementById('heroSubtitleText').textContent = c.heroSubtitle;
  if (c.heroPrimaryCta) document.getElementById('heroPrimaryBtn').textContent = c.heroPrimaryCta;
  if (c.heroSecondaryCta) document.getElementById('heroSecondaryBtn').textContent = c.heroSecondaryCta;
  document.getElementById('homeNoticesSection').classList.toggle('hidden', c.showNotices === false);
  document.getElementById('homeQuickAccessSection').classList.toggle('hidden', c.showQuickAccess === false);
  document.getElementById('homeLatestVideosSection').classList.toggle('hidden', c.showLatestVideos === false);
  document.getElementById('heroChatBtn').classList.toggle('hidden', c.enableChat === false);
  if (c.educatorName) document.getElementById('homeFounderName').textContent = c.educatorName;
  if (c.educatorQualification) document.getElementById('homeFounderQual').textContent = c.educatorQualification;
};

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
    const ebooksCount = ebooksObj && typeof ebooksObj === 'object' ? Object.keys(ebooksObj).length : 0;

    document.getElementById('statHomeVideos').textContent = homeVideos.length;
    document.getElementById('statHomeEbooks').textContent = ebooksCount;
    document.getElementById('statHomeMcqs').textContent = mcqsList.length;

    renderHomeNotices();
    renderHomeVideos();
    if (showMsg) showToast('Synced live content!');
  } catch {
    renderHomeNotices();
    renderHomeVideos();
    if (showMsg) showToast('Could not sync. Check internet.');
  }
}

function renderHomeNotices() {
  const wrap = document.getElementById('noticesList');
  document.getElementById('noticeCountBadge').textContent = homeNotices.length ? `${homeNotices.length} active` : 'Live';
  if (!homeNotices.length) {
    wrap.innerHTML = `<div class="sm:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No notices right now. Live exam updates &amp; class announcements will appear here.</div>`;
    return;
  }
  const badgeMap = {
    Exam: 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400',
    Urgent: 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400',
    'Mock Test': 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    Class: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    Holiday: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300',
    Info: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    General: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
  };
  wrap.innerHTML = homeNotices.map((n, i) => {
    const body = n.body || n.message || '';
    const sched = n.scheduleText || n.scheduleDate || '';
    return `
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border ${n.pinned ? 'border-l-4 border-l-rose-500 border-slate-200 dark:border-slate-800' : 'border-slate-200 dark:border-slate-800'} shadow-sm space-y-2 anim-card" style="animation-delay:${i * 35}ms">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${n.pinned ? `<span class="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">Pinned</span>` : ''}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeMap[n.category] || badgeMap.General}">${esc(n.category || 'Notice')}</span>
          </div>
          <span class="text-[11px] text-slate-400 font-medium">${fmtDateShort(n.createdAt)}</span>
        </div>
        <h3 class="font-bold text-sm leading-snug">${esc(n.title)}</h3>
        ${body ? `<p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">${esc(body)}</p>` : ''}
        ${sched ? `<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300">📅 ${esc(sched)}</div>` : ''}
      </div>
    `;
  }).join('');
}

function renderHomeVideos() {
  const el = document.getElementById('homeLatestVideos');
  if (!homeVideos.length) {
    el.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No video lectures uploaded yet. New lectures appear here live.</div>`;
    return;
  }
  el.innerHTML = homeVideos.slice(0, 6).map((v, i) => `
    <a href="videos.html?v=${encodeURIComponent(v.id)}" class="block group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md hover:border-indigo-400 transition anim-card" style="animation-delay:${i * 30}ms">
      <div class="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden">
        ${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="${esc(v.title)}" loading="lazy" onerror="this.remove()" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />` : ''}
        <div class="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none"></div>
        <div class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold">${esc(v.duration || 'HD')}</div>
        <div class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-indigo-600/90 text-white text-[10px] font-bold">${esc(v.subject || 'Class 10')}</div>
      </div>
      <div class="p-3.5 space-y-1">
        <h3 class="font-bold text-sm leading-snug line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">${esc(v.title)}</h3>
        <div class="flex items-center justify-between text-[11px] text-slate-500">
          <span>${esc(v.educator || 'Sabiha Farhin Laskar')}</span>
          <span>${fmtDateShort(v.createdAt)}</span>
        </div>
      </div>
    </a>
  `).join('');
}

window.onManualRefresh = () => { syncSiteConfig(false); loadHomeData(true); };
window.onIdentityReady = () => { updateIdentityUI(); };

document.addEventListener('DOMContentLoaded', () => {
  loadHomeData(false);
  setInterval(() => loadHomeData(false), 25000);
});

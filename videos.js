// ==================== VIDEO LECTURES & YOUTUBE-STYLE PLAYER (videos.js) ====================
let allVideos = [];
let videoLikesMap = {};
let videoCommentsMap = {};
let activeVideoSubject = 'All';
let currentVideoId = null;
let currentVideoObj = null;
let isYtMinimized = false;
let ytSpinnerSafetyTimer = null;
let controlsHideTimer = null;
let lastTapTime = 0;
let lastTapSide = null;
let singleTapTimer = null;
let touchStartX = 0;
let touchStartY = 0;
let touchMoved = false;

function extractDriveId(url) {
  if (!url) return null;
  const s = String(url);
  const m1 = s.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if (m1) return m1[1];
  const m2 = s.match(/drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)/);
  if (m2) return m2[1];
  return null;
}

function classifyVideoSource(url) {
  const clean = String(url || '').trim();
  const ytId = extractYouTubeIdGlobal(clean);
  if (ytId) {
    return {
      type: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    };
  }
  const driveId = extractDriveId(clean);
  if (driveId) {
    return {
      type: 'drive',
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`
    };
  }
  return { type: 'direct', src: clean };
}

// ==================== YOUTUBE CIRCULAR LOADING SPINNER ====================
function showYtSpinner(label = 'Loading video...') {
  const sp = document.getElementById('ytLoadingSpinner');
  const lbl = document.getElementById('ytSpinnerLabel');
  if (lbl) lbl.textContent = label;
  if (sp) sp.classList.remove('hidden');
  clearTimeout(ytSpinnerSafetyTimer);
  ytSpinnerSafetyTimer = setTimeout(() => hideYtSpinner(), 6000);
}

function hideYtSpinner() {
  clearTimeout(ytSpinnerSafetyTimer);
  const sp = document.getElementById('ytLoadingSpinner');
  if (sp) sp.classList.add('hidden');
}

function showVideoError(msg) {
  hideYtSpinner();
  const box = document.getElementById('ytErrorOverlay');
  const txt = document.getElementById('ytErrorText');
  if (txt) txt.textContent = msg || 'Video could not be loaded. Check your internet connection and retry.';
  if (box) box.classList.remove('hidden');
}

function hideVideoError() {
  const box = document.getElementById('ytErrorOverlay');
  if (box) box.classList.add('hidden');
}

// ==================== DATA SYNC & GRID RENDER ====================
async function loadVideosData(showMsg = false) {
  try {
    const [vidsObj, likesObj, commentsObj] = await Promise.all([
      rtdbGet('videos'),
      rtdbGet('videoLikes').catch(() => null),
      rtdbGet('videoComments').catch(() => null)
    ]);

    allVideos = vidsObj && typeof vidsObj === 'object'
      ? Object.entries(vidsObj).map(([id, v]) => normalizeVideoRecord(id, v)).filter(Boolean)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      : [];
    videoLikesMap = likesObj && typeof likesObj === 'object' ? likesObj : {};
    videoCommentsMap = commentsObj && typeof commentsObj === 'object' ? commentsObj : {};

    renderSubjectChips();
    renderVideosGrid();
    if (currentVideoId) {
      updateLikeUI();
      renderVideoComments();
      renderUpNext();
    }

    if (!window._handledDeepLink) {
      window._handledDeepLink = true;
      const params = new URLSearchParams(window.location.search);
      const vid = params.get('v');
      if (vid && allVideos.some(v => v.id === vid)) {
        openVideoPlayer(vid);
      }
    }

    if (showMsg) showToast('Videos synced!');
  } catch {
    const countEl = document.getElementById('videosCountLabel');
    if (countEl) countEl.textContent = 'Connection error';
    const grid = document.getElementById('videosGrid');
    if (grid) {
      grid.innerHTML = `
        <div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 text-center space-y-3">
          <div class="text-xs font-semibold text-rose-500">Could not load videos from server. Check your internet connection.</div>
          <button type="button" onclick="loadVideosData(true)" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">↻ Retry Loading</button>
        </div>`;
    }
    if (showMsg) showToast('Could not load videos.');
  }
}

function renderSubjectChips() {
  const wrap = document.getElementById('videoSubjectChips');
  if (!wrap) return;
  const subjects = ['All', ...new Set(allVideos.map(v => (v.subject || 'General').trim()).filter(Boolean))];
  wrap.innerHTML = subjects.map(s => `
    <button type="button" onclick="setVideoSubject('${escJs(s)}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${activeVideoSubject === s
      ? 'bg-indigo-600 text-white shadow-sm'
      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'}">${esc(s)}</button>
  `).join('');
}

function setVideoSubject(subj) {
  activeVideoSubject = subj;
  renderSubjectChips();
  renderVideosGrid();
}

function renderVideosGrid() {
  const grid = document.getElementById('videosGrid');
  const q = (document.getElementById('videoSearchInput')?.value || '').trim().toLowerCase();
  const list = allVideos.filter(v => {
    const subjOk = activeVideoSubject === 'All' || (v.subject || 'General').trim() === activeVideoSubject;
    const qOk = !q || (v.title || '').toLowerCase().includes(q) || (v.subject || '').toLowerCase().includes(q) || (v.description || '').toLowerCase().includes(q);
    return subjOk && qOk;
  });

  const countEl = document.getElementById('videosCountLabel');
  if (countEl) countEl.textContent = `${list.length} lecture${list.length === 1 ? '' : 's'}`;

  if (!list.length) {
    grid.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No video lectures available yet.</div>`;
    return;
  }

  grid.innerHTML = list.map((v, i) => {
    const likes = videoLikesMap[v.id] ? Object.keys(videoLikesMap[v.id]).length : 0;
    const comments = videoCommentsMap[v.id] ? Object.keys(videoCommentsMap[v.id]).length : 0;
    return `
      <article onclick="openVideoPlayer('${escJs(v.id)}')" class="cursor-pointer group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md hover:border-indigo-400 transition anim-card" style="animation-delay:${i * 25}ms">
        <div class="relative aspect-video bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 overflow-hidden flex items-center justify-center">
          ${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="${esc(v.title)}" loading="lazy" onerror="this.remove()" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />` : ''}
          <div class="absolute inset-0 bg-black/15 group-hover:bg-black/30 transition flex items-center justify-center">
            <div class="w-12 h-12 rounded-full bg-indigo-600/90 text-white flex items-center justify-center shadow-lg">
              <svg class="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
            </div>
          </div>
          <span class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-indigo-600/95 text-white text-[10px] font-bold shadow-sm">${esc(v.subject || 'Class 10')}</span>
          <span class="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold">${esc(v.duration || 'HD')}</span>
        </div>
        <div class="p-4 space-y-2">
          <h3 class="font-bold text-sm leading-snug line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">${esc(v.title)}</h3>
          <div class="flex items-center justify-between text-[11px] text-slate-500">
            <span class="truncate">${esc(v.educator || 'Sabiha Farhin Laskar')}</span>
            <span class="flex items-center gap-2.5 flex-shrink-0 font-semibold">
              <span>👍 ${likes}</span>
              <span>💬 ${comments}</span>
            </span>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

// ==================== PLAYER ENGINE ====================
function openVideoPlayer(id) {
  const v = allVideos.find(x => x.id === id);
  if (!v) return;
  currentVideoId = id;
  currentVideoObj = v;
  isYtMinimized = false;

  const shell = document.getElementById('ytWatchShell');
  shell.classList.remove('hidden', 'yt-minimized');
  shell.classList.add('yt-expanded');
  pushOverlayHistory('ytWatch', () => minimizeYtPlayer(true));
  updateBodyScrollLock();

  document.getElementById('ytTitle').textContent = v.title || 'Video Lecture';
  document.getElementById('ytSubjectBadge').textContent = v.subject || 'Class 10';
  document.getElementById('ytEducatorName').textContent = v.educator || 'Sabiha Farhin Laskar';
  document.getElementById('ytDateText').textContent = fmtDateShort(v.createdAt) || 'Latest';
  document.getElementById('ytDescription').textContent = v.description || 'Watch carefully and note down important points for HSLC 2027.';
  document.getElementById('miniTitle').textContent = v.title || 'Playing Video';
  document.getElementById('miniSub').textContent = v.subject || 'HSLC 2027';

  loadCurrentVideoMedia();
  updateLikeUI();
  renderVideoComments();
  renderUpNext();
}

function loadCurrentVideoMedia() {
  if (!currentVideoObj) return;
  hideVideoError();

  const videoEl = document.getElementById('ytNativeVideo');
  const iframeEl = document.getElementById('ytEmbedIframe');
  const nativeControls = document.getElementById('ytNativeControls');
  const doubleTapLayer = document.getElementById('ytDoubleTapLayer');
  const centerPlayBtn = document.getElementById('ytCenterPlayBtn');
  const openExtLink = document.getElementById('ytOpenExternalBtn');
  if (openExtLink) openExtLink.href = currentVideoObj.url || '#';

  try {
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
  } catch {}
  iframeEl.src = 'about:blank';

  if (!currentVideoObj.url) {
    showVideoError('No video URL found for this lecture.');
    return;
  }

  showYtSpinner('Loading video...');
  const source = classifyVideoSource(currentVideoObj.url);

  if (source.type === 'direct') {
    iframeEl.classList.add('hidden');
    videoEl.classList.remove('hidden');
    nativeControls.classList.remove('hidden');
    doubleTapLayer.classList.remove('hidden');
    if (centerPlayBtn) centerPlayBtn.classList.add('hidden');

    if (currentVideoObj.thumbnail) videoEl.poster = currentVideoObj.thumbnail;
    else videoEl.removeAttribute('poster');

    videoEl.src = source.src;
    videoEl.playbackRate = parseFloat(document.getElementById('ytSpeedSelect')?.value || '1');
    videoEl.load();
    const p = videoEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Browser blocked autoplay — hide spinner and show big center Play button!
        hideYtSpinner();
        if (centerPlayBtn) centerPlayBtn.classList.remove('hidden');
      });
    }
  } else {
    videoEl.classList.add('hidden');
    nativeControls.classList.add('hidden');
    doubleTapLayer.classList.add('hidden');
    if (centerPlayBtn) centerPlayBtn.classList.add('hidden');
    iframeEl.classList.remove('hidden');
    iframeEl.onload = () => hideYtSpinner();
    iframeEl.onerror = () => showVideoError('Embedded player failed to load. Tap Open Externally or Retry.');
    iframeEl.src = source.embedUrl;
  }
}

function retryCurrentVideo() {
  loadCurrentVideoMedia();
}

function minimizeYtPlayer(fromPop = false) {
  const shell = document.getElementById('ytWatchShell');
  isYtMinimized = true;
  shell.style.transform = '';
  shell.classList.remove('yt-expanded', 'yt-dragging');
  shell.classList.add('yt-minimized');
  if (!fromPop) removeOverlayHistory('ytWatch');
  updateBodyScrollLock();
}

function expandYtPlayer() {
  const shell = document.getElementById('ytWatchShell');
  isYtMinimized = false;
  shell.style.transform = '';
  shell.classList.remove('yt-minimized', 'yt-dragging');
  shell.classList.add('yt-expanded');
  pushOverlayHistory('ytWatch', () => minimizeYtPlayer(true));
  updateBodyScrollLock();
}

function closeYtPlayer() {
  const videoEl = document.getElementById('ytNativeVideo');
  const iframeEl = document.getElementById('ytEmbedIframe');
  try { videoEl.pause(); videoEl.removeAttribute('src'); videoEl.load(); } catch {}
  iframeEl.src = 'about:blank';
  hideYtSpinner();
  hideVideoError();

  const shell = document.getElementById('ytWatchShell');
  shell.style.transform = '';
  shell.classList.add('hidden');
  shell.classList.remove('yt-expanded', 'yt-minimized', 'yt-dragging');
  removeOverlayHistory('ytWatch');
  currentVideoId = null;
  currentVideoObj = null;
  isYtMinimized = false;
  updateBodyScrollLock();
}

// ==================== NATIVE VIDEO CONTROLS & YOUTUBE SPINNER EVENTS ====================
function bindNativeVideoEvents() {
  const v = document.getElementById('ytNativeVideo');
  if (!v) return;

  const updatePlayIcons = () => {
    const paused = v.paused;
    document.getElementById('ytPlayIcon').classList.toggle('hidden', !paused);
    document.getElementById('ytPauseIcon').classList.toggle('hidden', paused);
    document.getElementById('miniPlayIcon').classList.toggle('hidden', !paused);
    document.getElementById('miniPauseIcon').classList.toggle('hidden', paused);
    const centerBtn = document.getElementById('ytCenterPlayBtn');
    if (centerBtn) centerBtn.classList.toggle('hidden', !paused || v.classList.contains('hidden'));
  };

  v.addEventListener('loadstart', () => { if (v.getAttribute('src')) showYtSpinner('Loading video...'); });
  v.addEventListener('waiting', () => showYtSpinner('Buffering...'));
  v.addEventListener('seeking', () => showYtSpinner('Seeking...'));
  v.addEventListener('stalled', () => showYtSpinner('Reconnecting...'));
  v.addEventListener('loadeddata', () => { hideYtSpinner(); hideVideoError(); updatePlayIcons(); });
  v.addEventListener('canplay', () => { hideYtSpinner(); hideVideoError(); updatePlayIcons(); });
  v.addEventListener('canplaythrough', () => { hideYtSpinner(); hideVideoError(); });
  v.addEventListener('playing', () => { hideYtSpinner(); hideVideoError(); updatePlayIcons(); flashControls(); });
  v.addEventListener('pause', () => { hideYtSpinner(); updatePlayIcons(); });
  v.addEventListener('ended', () => { hideYtSpinner(); updatePlayIcons(); });
  v.addEventListener('loadedmetadata', () => {
    document.getElementById('ytDurTime').textContent = fmtTime(v.duration);
    const bar = document.getElementById('ytSeekRange');
    if (bar) bar.max = Math.floor(v.duration || 100);
    if (v.paused) { hideYtSpinner(); updatePlayIcons(); }
  });
  v.addEventListener('timeupdate', () => {
    document.getElementById('ytCurTime').textContent = fmtTime(v.currentTime);
    const bar = document.getElementById('ytSeekRange');
    if (bar && !bar._dragging) bar.value = Math.floor(v.currentTime || 0);
  });
  v.addEventListener('error', () => {
    if (!v.getAttribute('src')) return;
    showVideoError('This video could not be played in the browser. Tap Retry or Open Externally.');
  });

  // Single-tap play/pause + Double-tap 10s seek (Android touch + PC click)
  const tapLayer = document.getElementById('ytDoubleTapLayer');
  tapLayer.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchMoved = false;
  }, { passive: true });
  tapLayer.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 1) return;
    if (Math.abs(e.touches[0].clientX - touchStartX) > 12 || Math.abs(e.touches[0].clientY - touchStartY) > 12) {
      touchMoved = true;
    }
  }, { passive: true });
  tapLayer.addEventListener('touchend', (e) => {
    if (touchMoved) return;
    const rect = tapLayer.getBoundingClientRect();
    const x = (e.changedTouches[0]?.clientX || 0) - rect.left;
    const side = x < rect.width * 0.35 ? 'left' : (x > rect.width * 0.65 ? 'right' : 'center');
    const now = Date.now();
    if (side !== 'center' && side === lastTapSide && (now - lastTapTime) < 300) {
      clearTimeout(singleTapTimer);
      e.preventDefault();
      seekVideoBy(side === 'left' ? -10 : 10);
      lastTapTime = 0;
      lastTapSide = null;
    } else {
      lastTapTime = now;
      lastTapSide = side;
      clearTimeout(singleTapTimer);
      singleTapTimer = setTimeout(() => { toggleVideoPlay(); }, 240);
    }
  });
  tapLayer.addEventListener('click', (e) => {
    if (e.pointerType === 'touch') return;
    toggleVideoPlay();
  });
}

function flashControls() {
  const c = document.getElementById('ytNativeControls');
  if (!c) return;
  c.classList.remove('opacity-0');
  clearTimeout(controlsHideTimer);
  controlsHideTimer = setTimeout(() => {
    const v = document.getElementById('ytNativeVideo');
    if (v && !v.paused) c.classList.add('opacity-0');
  }, 3200);
}

function toggleVideoPlay() {
  const v = document.getElementById('ytNativeVideo');
  if (!v || v.classList.contains('hidden')) return;
  if (v.paused) {
    v.play().catch(() => {});
  } else {
    v.pause();
  }
  flashControls();
}

function seekVideoBy(delta) {
  const v = document.getElementById('ytNativeVideo');
  if (!v || v.classList.contains('hidden')) return;
  v.currentTime = Math.max(0, Math.min(v.duration || 0, (v.currentTime || 0) + delta));
  hapticTap(10);
  const badge = document.getElementById(delta < 0 ? 'ytSeekLeftBadge' : 'ytSeekRightBadge');
  if (badge) {
    badge.classList.remove('hidden');
    clearTimeout(badge._t);
    badge._t = setTimeout(() => badge.classList.add('hidden'), 650);
  }
}

function onSeekInput(val) {
  const v = document.getElementById('ytNativeVideo');
  if (v) v.currentTime = Number(val) || 0;
}

function changeVideoSpeed(val) {
  const v = document.getElementById('ytNativeVideo');
  if (v) v.playbackRate = parseFloat(val) || 1;
  showToast('Speed: ' + val + 'x');
}

function toggleVideoMute() {
  const v = document.getElementById('ytNativeVideo');
  if (!v) return;
  v.muted = !v.muted;
  document.getElementById('ytMuteBtn').textContent = v.muted ? '🔇' : '🔊';
}

function toggleVideoFullscreen() {
  const stage = document.getElementById('ytStageWrap');
  const v = document.getElementById('ytNativeVideo');
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else if (stage && stage.requestFullscreen) {
    stage.requestFullscreen().catch(() => {
      if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    });
  } else if (v && v.webkitEnterFullscreen) {
    v.webkitEnterFullscreen();
  }
}

// ==================== LIKES, COMMENTS & UP NEXT ====================
function updateLikeUI() {
  if (!currentVideoId) return;
  const likesObj = videoLikesMap[currentVideoId] || {};
  const myKey = displayPhone() || HSLC.deviceId;
  const liked = !!likesObj[myKey] || !!HSLC.localLikes[currentVideoId];
  const count = Object.keys(likesObj).length;
  const btn = document.getElementById('ytLikeBtn');
  document.getElementById('ytLikeCount').textContent = count;
  btn.classList.toggle('bg-indigo-600', liked);
  btn.classList.toggle('text-white', liked);
  btn.classList.toggle('bg-slate-100', !liked);
  btn.classList.toggle('dark:bg-slate-800', !liked);
}

async function toggleVideoLike() {
  if (!currentVideoId) return;
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  const myKey = displayPhone() || HSLC.deviceId;
  const likesObj = videoLikesMap[currentVideoId] || {};
  const isLiked = !!likesObj[myKey];
  hapticTap(10);

  try {
    if (isLiked) {
      await rtdbDelete(`videoLikes/${currentVideoId}/${myKey}`);
      delete likesObj[myKey];
      delete HSLC.localLikes[currentVideoId];
    } else {
      const payload = { fullName: displayName(), phone: displayPhone(), createdAt: Date.now() };
      await rtdbPut(`videoLikes/${currentVideoId}/${myKey}`, payload);
      likesObj[myKey] = payload;
      HSLC.localLikes[currentVideoId] = true;
    }
    videoLikesMap[currentVideoId] = likesObj;
    lsSet('hslc_local_likes', HSLC.localLikes);
    updateLikeUI();
    renderVideosGrid();
  } catch {
    showToast('Could not update like.');
  }
}

function renderVideoComments() {
  const listEl = document.getElementById('ytCommentsList');
  const countEl = document.getElementById('ytCommentCount');
  if (!currentVideoId || !listEl) return;
  const raw = videoCommentsMap[currentVideoId] || {};
  const comments = Object.entries(raw).map(([id, c]) => ({ id, ...c }))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));

  countEl.textContent = comments.length;
  if (!comments.length) {
    listEl.innerHTML = `<div class="text-xs text-slate-500 text-center py-4">No doubts or comments yet. Be the first to ask!</div>`;
    return;
  }

  const myPhone = displayPhone();
  listEl.innerHTML = comments.map(c => {
    const isMine = !c.isAdmin && ((myPhone && c.phone === myPhone) || c.deviceId === HSLC.deviceId);
    return `
      <div class="p-3 rounded-2xl ${c.isAdmin ? 'bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30' : 'bg-slate-50 dark:bg-slate-800/70'} space-y-1">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-bold text-xs truncate">${esc(c.fullName || 'Student')}</span>
            ${c.isAdmin ? `<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">Educator</span>` : ''}
            ${c.pinned ? `<span class="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-bold">Pinned</span>` : ''}
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <span class="text-[10px] text-slate-400">${fmtDateShort(c.createdAt)}</span>
            ${isMine ? `<button type="button" onclick="deleteVideoComment('${escJs(c.id)}')" class="text-[10px] font-bold text-rose-500 hover:underline">Delete</button>` : ''}
          </div>
        </div>
        <p class="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">${esc(c.text)}</p>
      </div>
    `;
  }).join('');
}

async function postVideoComment(e) {
  e.preventDefault();
  if (!currentVideoId) return;
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  const input = document.getElementById('ytCommentInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  try {
    await rtdbPost(`videoComments/${currentVideoId}`, {
      fullName: displayName(), phone: displayPhone(), deviceId: HSLC.deviceId,
      text, isAdmin: false, pinned: false, createdAt: Date.now()
    });
    await loadVideosData(false);
    showToast('Comment posted!');
  } catch {
    input.value = text;
    showToast('Failed to post comment.');
  }
}

async function deleteVideoComment(cid) {
  if (!currentVideoId || !confirm('Delete your comment?')) return;
  try {
    await rtdbDelete(`videoComments/${currentVideoId}/${cid}`);
    await loadVideosData(false);
    showToast('Comment deleted.');
  } catch {
    showToast('Could not delete comment.');
  }
}

function renderUpNext() {
  const wrap = document.getElementById('ytUpNextList');
  if (!wrap) return;
  const others = allVideos.filter(v => v.id !== currentVideoId).slice(0, 8);
  if (!others.length) {
    wrap.innerHTML = `<div class="text-xs text-slate-500">No more videos in this list.</div>`;
    return;
  }
  wrap.innerHTML = others.map(v => `
    <button type="button" onclick="openVideoPlayer('${escJs(v.id)}')" class="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition">
      <div class="w-28 aspect-video rounded-xl bg-slate-900 overflow-hidden flex-shrink-0 relative flex items-center justify-center">
        ${v.thumbnail ? `<img src="${esc(v.thumbnail)}" alt="" onerror="this.remove()" class="w-full h-full object-cover" />` : `<span class="text-white text-xs">▶</span>`}
        <span class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[9px] font-bold">${esc(v.duration || 'HD')}</span>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-xs font-bold line-clamp-2 leading-snug">${esc(v.title)}</div>
        <div class="text-[11px] text-slate-500 mt-0.5 truncate">${esc(v.subject || 'Class 10')}</div>
      </div>
    </button>
  `).join('');
}

document.addEventListener('keydown', (e) => {
  const shell = document.getElementById('ytWatchShell');
  if (!shell || shell.classList.contains('hidden') || isYtMinimized) return;
  const tag = (e.target && e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (e.key === 'Escape') { closeYtPlayer(); return; }
  if (e.key === ' ' || e.key.toLowerCase() === 'k') { e.preventDefault(); toggleVideoPlay(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); seekVideoBy(-10); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); seekVideoBy(10); }
  else if (e.key.toLowerCase() === 'm') { toggleVideoMute(); }
  else if (e.key.toLowerCase() === 'f') { toggleVideoFullscreen(); }
});

window.onManualRefresh = () => { syncSiteConfig(false); loadVideosData(true); };


// ==================== YOUTUBE-STYLE SWIPE DOWN TO MINIMIZE ====================
function bindSwipeDownToMinimize() {
  const shell = document.getElementById('ytWatchShell');
  const dragBar = document.getElementById('ytDragBar');
  const tapLayer = document.getElementById('ytDoubleTapLayer');
  if (!shell) return;

  let startY = 0;
  let currentY = 0;
  let dragging = false;

  const onStart = (e) => {
    if (isYtMinimized || !e.touches || e.touches.length !== 1) return;
    startY = e.touches[0].clientY;
    currentY = startY;
    dragging = false;
  };
  const onMove = (e) => {
    if (isYtMinimized || !e.touches || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startY;
    if (dy > 14) {
      dragging = true;
      currentY = e.touches[0].clientY;
      shell.classList.add('yt-dragging');
      const clamped = Math.min(dy, 360);
      shell.style.transform = `translate3d(0, ${clamped}px, 0)`;
      if (e.cancelable) e.preventDefault();
    }
  };
  const onEnd = () => {
    if (!dragging) return;
    const dy = currentY - startY;
    shell.classList.remove('yt-dragging');
    if (dy > 95) {
      hapticTap(10);
      minimizeYtPlayer(false);
    } else {
      shell.style.transform = '';
    }
    dragging = false;
  };

  if (dragBar) {
    dragBar.addEventListener('touchstart', onStart, { passive: true });
    dragBar.addEventListener('touchmove', onMove, { passive: false });
    dragBar.addEventListener('touchend', onEnd, { passive: true });
  }
  if (tapLayer) {
    tapLayer.addEventListener('touchstart', onStart, { passive: true });
    tapLayer.addEventListener('touchmove', onMove, { passive: false });
    tapLayer.addEventListener('touchend', onEnd, { passive: true });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  bindNativeVideoEvents();
  bindSwipeDownToMinimize();
  loadVideosData(false);
});

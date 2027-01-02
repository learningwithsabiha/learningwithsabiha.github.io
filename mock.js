// ==================== STRICT MODERN MOCK TEST ENGINE (mock.js) ====================
let allMcqs = [];
let allRemoteResults = [];
let allTestConfigs = {};
let mockScheduleTicker = null;
function subjSlug(s) { return String(s || 'general').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'general'; }
function getTestCfg(subj) { return allTestConfigs[subjSlug(subj)] || {}; }
function fmtCountdownShort(ms) { const tot = Math.max(0, Math.ceil(ms / 1000)); const d = Math.floor(tot / 86400); const h = Math.floor((tot % 86400) / 3600); const m = Math.floor((tot % 3600) / 60); const s = tot % 60; return (d > 0 ? d + 'd ' : '') + String(h).padStart(2,'0') + 'h ' + String(m).padStart(2,'0') + 'm ' + String(s).padStart(2,'0') + 's'; }
let quizQuestions = [];
let quizSubject = '';
let quizIsMistakeMode = false;
let quizIndex = 0;
let quizAnswers = {};
let quizRemainingSec = 0;
let quizTotalSec = 0;
let quizTimerInterval = null;
let lastResultEntry = null;

function getAttemptedSubjectsMap() {
  return lsGet('hslc_attempted_subjects', {});
}
function hasAttemptedSubject(subj) {
  const localMap = getAttemptedSubjectsMap();
  if (localMap[subj]) return localMap[subj];
  const myPhone = displayPhone();
  if (!myPhone) return null;
  const remote = allRemoteResults.find(r => r && r.phone === myPhone && (r.subject || '') === subj);
  if (remote) {
    localMap[subj] = remote;
    lsSet('hslc_attempted_subjects', localMap);
    return remote;
  }
  return null;
}

async function loadMockTestsData(showMsg = false) {
  try {
    const [mcqs, resObj, cfgObj] = await Promise.all([
      fetchAllMcqsUniversal(),
      rtdbGet('results').catch(() => null),
      rtdbGet('testConfigs').catch(() => null)
    ]);
    allMcqs = mcqs;
    allRemoteResults = resObj && typeof resObj === 'object' ? Object.values(resObj).filter(Boolean) : [];
    allTestConfigs = cfgObj && typeof cfgObj === 'object' ? cfgObj : {};
    renderMockSubjects();
    renderMistakeRevisionCard();
    renderLeaderboard();
    renderPastResults();
    if (showMsg) showToast('Mock tests synced!');
  } catch {
    const wrap = document.getElementById('mockSubjectsGrid');
    if (wrap) wrap.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 text-center space-y-3"><div class="text-xs font-semibold text-rose-500">Could not load mock tests. Check your internet.</div><button type="button" onclick="loadMockTestsData(true)" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">↻ Retry</button></div>`;
  }
}

// #6 Smart Mistake Revision Quiz Card
function renderMistakeRevisionCard() {
  const wrap = document.getElementById('mistakeRevisionWrap');
  if (!wrap) return;
  const mistakes = lsGet('hslc_mistakes', []);
  if (!mistakes.length) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  document.getElementById('mistakeCountText').textContent = `${mistakes.length} question${mistakes.length === 1 ? '' : 's'} to revise`;
}
function startMistakeRevisionQuiz() {
  const mistakes = lsGet('hslc_mistakes', []);
  if (!mistakes.length) return;
  beginQuizSession('Mistake Revision', mistakes, true);
}

function renderMockSubjects() {
  const wrap = document.getElementById('mockSubjectsGrid');
  if (!wrap) return;
  if (!allMcqs.length) {
    wrap.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No mock test questions uploaded yet.</div>`;
    return;
  }
  const grouped = {};
  allMcqs.forEach(q => { const s = (q.subject || 'General').trim(); if (!grouped[s]) grouped[s] = []; grouped[s].push(q); });
  const now = Date.now();
  let hasUpcoming = false;

  wrap.innerHTML = Object.keys(grouped).sort().map((subj, i) => {
    const count = grouped[subj].length;
    const cfg = getTestCfg(subj);
    const durMin = Math.max(1, Number(cfg.durationMinutes) || count);
    const isDisabled = cfg.enabled === false;
    const startMs = cfg.startAt ? new Date(cfg.startAt).getTime() : 0;
    const isScheduled = startMs > now;
    if (isScheduled) hasUpcoming = true;
    const attempt = hasAttemptedSubject(subj);

    let badgeHtml = `<span class="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 text-[10px] font-extrabold">ONE ATTEMPT ONLY</span>`;
    let actionHtml = `<button type="button" onclick="startMockQuiz('${escJs(subj)}')" class="w-full min-h-[44px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition">Start Official Test →</button>`;

    if (attempt) {
      badgeHtml = `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">✓ COMPLETED</span>`;
      actionHtml = `<div class="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold text-center flex items-center justify-center">Score: ${attempt.score}/${attempt.total} (${attempt.percent}%) • Locked</div>`;
    } else if (isDisabled) {
      badgeHtml = `<span class="px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-extrabold">CLOSED BY ADMIN</span>`;
      actionHtml = `<div class="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-extrabold text-center flex items-center justify-center">🔒 Test Currently Locked</div>`;
    } else if (isScheduled) {
      badgeHtml = `<span class="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold">⏳ SCHEDULED</span>`;
      const niceDate = new Date(startMs).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      actionHtml = `<div class="w-full min-h-[44px] py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] font-extrabold text-center flex flex-col items-center justify-center"><span>Starts in <span class="font-mono" data-sched-ms="${startMs}">${fmtCountdownShort(startMs - now)}</span></span><span class="text-[9.5px] opacity-80 font-semibold">${esc(niceDate)}</span></div>`;
    }

    return `
      <div class="card-interactive p-5 rounded-2xl bg-white dark:bg-slate-900 border ${attempt ? 'border-emerald-300 dark:border-emerald-500/40' : isScheduled ? 'border-amber-300 dark:border-amber-500/40' : 'border-slate-200 dark:border-slate-800'} shadow-sm flex flex-col justify-between gap-4 anim-card" style="animation-delay:${i * 25}ms">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            ${badgeHtml}
            <span class="text-xs font-extrabold text-slate-500">${count} MCQ${count === 1 ? '' : 's'}</span>
          </div>
          <h3 class="font-extrabold font-display text-base">${esc(subj)}</h3>
          <p class="text-xs text-slate-500">⏱ ${durMin} min timer • Mandatory single choice</p>
        </div>
        ${actionHtml}
      </div>
    `;
  }).join('');

  clearInterval(mockScheduleTicker);
  if (hasUpcoming) {
    mockScheduleTicker = setInterval(() => {
      const els = document.querySelectorAll('[data-sched-ms]');
      let unlockedAny = false;
      els.forEach(el => {
        const target = Number(el.getAttribute('data-sched-ms') || 0);
        const rem = target - Date.now();
        if (rem <= 0) unlockedAny = true;
        else el.textContent = fmtCountdownShort(rem);
      });
      if (unlockedAny) {
        clearInterval(mockScheduleTicker);
        showToast('Scheduled test is now LIVE!');
        renderMockSubjects();
      }
    }, 1000);
  }
}

function startMockQuiz(subj) {
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  if (hasAttemptedSubject(subj)) {
    showToast('You have already attempted this test once.');
    return;
  }
  const cfg = getTestCfg(subj);
  if (cfg.enabled === false) { showToast('This test is currently closed by admin.'); return; }
  if (cfg.startAt && new Date(cfg.startAt).getTime() > Date.now()) {
    showToast('This test has not started yet.');
    return;
  }
  const qs = allMcqs.filter(q => (q.subject || 'General').trim() === subj);
  if (!qs.length) return;
  const customDurSec = Number(cfg.durationMinutes) > 0 ? Math.round(Number(cfg.durationMinutes) * 60) : 0;
  beginQuizSession(subj, qs, false, customDurSec);
}

function beginQuizSession(label, qs, isMistakeMode, customDurSec = 0) {
  quizSubject = label;
  quizQuestions = qs;
  quizIsMistakeMode = isMistakeMode;
  quizIndex = 0;
  quizAnswers = {};
  quizTotalSec = customDurSec > 0 ? customDurSec : Math.max(60, qs.length * 60);
  quizRemainingSec = quizTotalSec;

  document.getElementById('mockLobbyView').classList.add('hidden');
  document.getElementById('mockResultView').classList.add('hidden');
  document.getElementById('mockQuizView').classList.remove('hidden');
  document.getElementById('quizSubjectTitle').textContent = label;
  pushOverlayHistory('mockQuiz', () => exitQuizToLobby(true));

  clearInterval(quizTimerInterval);
  updateCountdownDisplay();
  quizTimerInterval = setInterval(() => {
    quizRemainingSec--;
    updateCountdownDisplay();
    if (quizRemainingSec <= 0) {
      clearInterval(quizTimerInterval);
      showToast('Time up! Auto-submitting test...');
      submitMockQuiz(true);
    }
  }, 1000);

  renderQuizQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateCountdownDisplay() {
  const el = document.getElementById('quizTimerText');
  const pill = document.getElementById('quizTimerPill');
  if (el) el.textContent = fmtTime(Math.max(0, quizRemainingSec));
  if (pill) {
    const low = quizRemainingSec <= 60;
    pill.classList.toggle('bg-rose-600', low);
    pill.classList.toggle('text-white', low);
    pill.classList.toggle('anim-pulse-dot', low);
    pill.classList.toggle('bg-indigo-50', !low);
    pill.classList.toggle('text-indigo-600', !low);
  }
}

function renderQuizQuestion() {
  const q = quizQuestions[quizIndex];
  if (!q) return;
  const total = quizQuestions.length;
  document.getElementById('quizProgressLabel').textContent = `Question ${quizIndex + 1} of ${total}`;
  document.getElementById('quizProgressBar').style.width = `${Math.round(((quizIndex + 1) / total) * 100)}%`;
  document.getElementById('quizQuestionText').textContent = q.question;

  const opts = q.options || [];
  const chosen = quizAnswers[quizIndex];
  const letters = ['A', 'B', 'C', 'D'];
  document.getElementById('quizOptionsWrap').innerHTML = opts.map((opt, idx) => {
    const sel = chosen === idx;
    return `
      <button type="button" onclick="selectQuizOption(${idx})" class="w-full min-h-[52px] p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 transition ${sel
        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md scale-[1.01]'
        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}">
        <span class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold flex-shrink-0 border-2 ${sel ? 'bg-white text-indigo-700 border-white' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-600'}">${sel ? '●' : letters[idx] || idx + 1}</span>
        <span class="text-sm font-semibold leading-snug">${esc(opt)}</span>
      </button>
    `;
  }).join('');

  document.getElementById('quizPrevBtn').disabled = quizIndex === 0;
  const isLast = quizIndex === total - 1;
  document.getElementById('quizNextBtn').classList.toggle('hidden', isLast);
  document.getElementById('quizSubmitBtn').classList.toggle('hidden', !isLast);
}

function selectQuizOption(idx) {
  quizAnswers[quizIndex] = idx;
  hapticTap(8);
  renderQuizQuestion();
}

function ensureCurrentAnswered() {
  if (quizAnswers[quizIndex] === undefined) {
    hapticTap(25);
    showToast('Please select one option to continue!');
    const box = document.getElementById('quizQuestionCard');
    if (box) { box.classList.remove('anim-shake'); void box.offsetWidth; box.classList.add('anim-shake'); }
    return false;
  }
  return true;
}

function prevQuizQuestion() { if (quizIndex > 0) { quizIndex--; renderQuizQuestion(); } }
function nextQuizQuestion() {
  if (!ensureCurrentAnswered()) return;
  if (quizIndex < quizQuestions.length - 1) { quizIndex++; renderQuizQuestion(); }
}
function exitQuizToLobby(fromPop = false) {
  clearInterval(quizTimerInterval);
  if (!fromPop) removeOverlayHistory('mockQuiz');
  document.getElementById('mockQuizView').classList.add('hidden');
  document.getElementById('mockResultView').classList.add('hidden');
  document.getElementById('mockLobbyView').classList.remove('hidden');
  renderMockSubjects();
  renderMistakeRevisionCard();
  renderLeaderboard();
  renderPastResults();
}

async function submitMockQuiz(isAutoTimeout = false) {
  if (!isAutoTimeout && !ensureCurrentAnswered()) return;
  clearInterval(quizTimerInterval);
  let correct = 0;
  const letters = ['A', 'B', 'C', 'D'];
  const wrongOnes = [];

  const reviewHtml = quizQuestions.map((q, i) => {
    const opts = q.options || [];
    const ansIdx = q.answer || 0;
    const userIdx = quizAnswers[i];
    const isRight = userIdx === ansIdx;
    if (isRight) correct++;
    else wrongOnes.push(q);
    return `
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border ${isRight ? 'border-emerald-300 dark:border-emerald-500/40' : 'border-rose-300 dark:border-rose-500/40'} space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="text-xs font-bold leading-snug">${i + 1}. ${esc(q.question)}</div>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold flex-shrink-0 ${isRight ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${isRight ? 'Correct' : 'Wrong'}</span>
        </div>
        <div class="text-[11px] text-slate-600 dark:text-slate-400">Your Answer: <strong class="${isRight ? 'text-emerald-600' : 'text-rose-600'}">${userIdx !== undefined ? `${letters[userIdx]}. ${esc(opts[userIdx])}` : 'Unanswered'}</strong></div>
        ${!isRight ? `<div class="text-[11px] text-emerald-700 dark:text-emerald-400">Correct Answer: <strong>${letters[ansIdx]}. ${esc(opts[ansIdx] || '')}</strong></div>` : ''}
        ${q.explanation ? `<div class="text-[11px] text-slate-500 pt-1">${esc(q.explanation)}</div>` : ''}
      </div>`;
  }).join('');

  const total = quizQuestions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const elapsedSec = Math.max(1, quizTotalSec - Math.max(0, quizRemainingSec));

  // Save wrong questions for #6 Smart Mistake Revision
  if (!quizIsMistakeMode) {
    const existingMistakes = lsGet('hslc_mistakes', []);
    const seen = new Set(existingMistakes.map(x => x.question));
    wrongOnes.forEach(w => { if (!seen.has(w.question)) existingMistakes.push(w); });
    lsSet('hslc_mistakes', existingMistakes.slice(0, 50));
  } else {
    lsSet('hslc_mistakes', wrongOnes);
  }

  document.getElementById('mockQuizView').classList.add('hidden');
  document.getElementById('mockResultView').classList.remove('hidden');
  document.getElementById('resPercentText').textContent = percent + '%';
  document.getElementById('resScoreLine').textContent = `${correct} / ${total} Correct • Time: ${fmtTime(elapsedSec)}`;
  document.getElementById('resStudentLine').textContent = `${displayName()} (+91 ${displayPhone()}) • ${quizSubject}`;
  document.getElementById('resReviewList').innerHTML = reviewHtml;

  const entry = {
    fullName: displayName(), phone: displayPhone(), subject: quizSubject,
    score: correct, total, percent, timeSec: elapsedSec, createdAt: Date.now()
  };
  lastResultEntry = entry;
  updateDailyStreak(20 + correct * 2);

  if (!quizIsMistakeMode) {
    const attempted = getAttemptedSubjectsMap();
    attempted[quizSubject] = entry;
    lsSet('hslc_attempted_subjects', attempted);
    HSLC.localResults.unshift(entry);
    HSLC.localResults = HSLC.localResults.slice(0, 30);
    lsSet('hslc_local_results', HSLC.localResults);
    allRemoteResults.push(entry);
    rtdbPost('results', entry).catch(() => {});
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// #9 Downloadable Scorecard PNG Generator
function downloadScorecardPng() {
  const r = lastResultEntry || HSLC.localResults[0];
  if (!r) { showToast('No scorecard available yet.'); return; }
  const c = document.createElement('canvas');
  c.width = 900; c.height = 560;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 900, 560);
  grad.addColorStop(0, '#312e81'); grad.addColorStop(0.55, '#4338ca'); grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 900, 560);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 4; ctx.strokeRect(24, 24, 852, 512);
  ctx.fillStyle = '#a5b4fc'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HSLC LEARNING HUB — OFFICIAL SCORECARD', 450, 82);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 88px sans-serif';
  ctx.fillText(`${r.percent}%`, 450, 210);
  ctx.fillStyle = '#d1fae5'; ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`Score: ${r.score} / ${r.total} Correct`, 450, 268);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px sans-serif';
  ctx.fillText(r.fullName || displayName(), 450, 340);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '22px sans-serif';
  ctx.fillText(`${r.subject} • Time: ${fmtTime(r.timeSec || 0)} • ${fmtDateShort(r.createdAt)}`, 450, 385);
  ctx.fillStyle = '#34d399'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Guided by Sabiha Farhin Laskar (B.A, B.Ed • 5+ yrs experience)', 450, 488);

  const link = document.createElement('a');
  link.download = `HSLC-Scorecard-${(r.subject || 'Mock').replace(/\s+/g, '-')}.png`;
  link.href = c.toDataURL('image/png');
  link.click();
  showToast('Scorecard PNG downloaded!');
}

// #3 Top 10 Leaderboard
function renderLeaderboard() {
  const wrap = document.getElementById('leaderboardList');
  if (!wrap) return;
  if (!allRemoteResults.length) {
    wrap.innerHTML = `<div class="text-xs text-slate-500 text-center py-4">Take a mock test to appear on the Top 10 Leaderboard!</div>`;
    return;
  }
  // Aggregate total correct score & best percent per unique student phone
  const byStudent = {};
  allRemoteResults.forEach(r => {
    const key = r.phone || r.fullName || 'anon';
    if (!byStudent[key]) byStudent[key] = { name: r.fullName || 'Student', totalScore: 0, totalQ: 0, tests: 0 };
    byStudent[key].totalScore += Number(r.score || 0);
    byStudent[key].totalQ += Number(r.total || 0);
    byStudent[key].tests += 1;
  });
  const top = Object.values(byStudent)
    .map(s => ({ ...s, pct: s.totalQ ? Math.round((s.totalScore / s.totalQ) * 100) : 0 }))
    .sort((a, b) => b.totalScore - a.totalScore || b.pct - a.pct)
    .slice(0, 10);
  const medals = ['🥇', '🥈', '🥉'];
  wrap.innerHTML = top.map((s, idx) => `
    <div class="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-xs">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="w-7 text-center font-extrabold text-sm flex-shrink-0">${medals[idx] || '#' + (idx + 1)}</span>
        <div class="min-w-0">
          <div class="font-bold truncate">${esc(s.name)}</div>
          <div class="text-[10.5px] text-slate-500">${s.tests} test${s.tests === 1 ? '' : 's'}</div>
        </div>
      </div>
      <span class="px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-extrabold flex-shrink-0">${s.totalScore} pts (${s.pct}%)</span>
    </div>
  `).join('');
}

function renderPastResults() {
  const wrap = document.getElementById('pastResultsList');
  if (!wrap) return;
  if (!HSLC.localResults.length) { wrap.innerHTML = `<div class="text-xs text-slate-500">No mock tests attempted on this device yet.</div>`; return; }
  wrap.innerHTML = HSLC.localResults.slice(0, 6).map(r => `
    <div class="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs">
      <div class="min-w-0"><div class="font-bold truncate">${esc(r.subject)}</div><div class="text-[11px] text-slate-500">${fmtDateShort(r.createdAt)} • ${fmtTime(r.timeSec || 0)}</div></div>
      <div class="px-2.5 py-1 rounded-lg font-extrabold ${r.percent >= 70 ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}">${r.score}/${r.total} (${r.percent}%)</div>
    </div>`).join('');
}

document.addEventListener('keydown', (e) => {
  const qView = document.getElementById('mockQuizView');
  if (!qView || qView.classList.contains('hidden')) return;
  const k = e.key.toLowerCase();
  if (k === '1' || k === 'a') selectQuizOption(0);
  else if (k === '2' || k === 'b') selectQuizOption(1);
  else if (k === '3' || k === 'c') selectQuizOption(2);
  else if (k === '4' || k === 'd') selectQuizOption(3);
  else if (e.key === 'ArrowRight') nextQuizQuestion();
  else if (e.key === 'ArrowLeft') prevQuizQuestion();
});
window.onManualRefresh = () => { syncSiteConfig(false); loadMockTestsData(true); };
window.onIdentityReady = () => { updateIdentityUI(); renderMockSubjects(); };
document.addEventListener('DOMContentLoaded', () => { loadMockTestsData(false); });

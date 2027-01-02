// ==================== MOCK TEST ENGINE (mock.js) ====================
let allMcqs = [];
let quizQuestions = [];
let quizSubject = '';
let quizIndex = 0;
let quizAnswers = {};
let quizSeconds = 0;
let quizTimerInterval = null;

async function loadMockTestsData(showMsg = false) {
  try {
    allMcqs = await fetchAllMcqsUniversal();
    renderMockSubjects();
    renderPastResults();
    if (showMsg) showToast('Mock tests synced!');
  } catch {
    const wrap = document.getElementById('mockSubjectsGrid');
    if (wrap) {
      wrap.innerHTML = `
        <div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 text-center space-y-3">
          <div class="text-xs font-semibold text-rose-500">Could not load mock tests. Check your internet connection.</div>
          <button type="button" onclick="loadMockTestsData(true)" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">↻ Retry Loading</button>
        </div>`;
    }
    if (showMsg) showToast('Could not load mock tests.');
  }
}

function renderMockSubjects() {
  const wrap = document.getElementById('mockSubjectsGrid');
  if (!wrap) return;
  if (!allMcqs.length) {
    wrap.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No mock test questions uploaded yet. Daily MCQ sets will appear here live!</div>`;
    return;
  }

  const grouped = {};
  allMcqs.forEach(q => {
    const s = (q.subject || 'General').trim();
    if (!grouped[s]) grouped[s] = [];
    grouped[s].push(q);
  });

  const subjects = Object.keys(grouped).sort();
  wrap.innerHTML = subjects.map((subj, i) => {
    const count = grouped[subj].length;
    return `
      <div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-indigo-400 transition flex flex-col justify-between gap-4 anim-card" style="animation-delay:${i * 25}ms">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold">ASSEB HSLC</span>
            <span class="text-xs font-extrabold text-slate-500">${count} MCQ${count === 1 ? '' : 's'}</span>
          </div>
          <h3 class="font-extrabold font-display text-base">${esc(subj)}</h3>
          <p class="text-xs text-slate-500">Timed practice with instant scorecard &amp; answer review.</p>
        </div>
        <button type="button" onclick="startMockQuiz('${escJs(subj)}')" class="w-full min-h-[44px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition">Start Mock Test →</button>
      </div>
    `;
  }).join('');
}

function startMockQuiz(subj) {
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  quizSubject = subj;
  quizQuestions = allMcqs.filter(q => (q.subject || 'General').trim() === subj);
  if (!quizQuestions.length) return;

  quizIndex = 0;
  quizAnswers = {};
  quizSeconds = 0;

  document.getElementById('mockLobbyView').classList.add('hidden');
  document.getElementById('mockResultView').classList.add('hidden');
  document.getElementById('mockQuizView').classList.remove('hidden');
  pushOverlayHistory('mockQuiz', () => exitQuizToLobby(true));
  document.getElementById('quizSubjectTitle').textContent = subj;

  clearInterval(quizTimerInterval);
  document.getElementById('quizTimerText').textContent = '0:00';
  quizTimerInterval = setInterval(() => {
    quizSeconds++;
    document.getElementById('quizTimerText').textContent = fmtTime(quizSeconds);
  }, 1000);

  renderQuizQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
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
    const isSelected = chosen === idx;
    return `
      <button type="button" onclick="selectQuizOption(${idx})" class="w-full min-h-[52px] p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${isSelected
        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}">
        <span class="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold flex-shrink-0 ${isSelected ? 'bg-white/20 text-white' : 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400'}">${letters[idx] || idx + 1}</span>
        <span class="text-sm font-medium leading-snug">${esc(opt)}</span>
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

function prevQuizQuestion() {
  if (quizIndex > 0) { quizIndex--; renderQuizQuestion(); }
}

function nextQuizQuestion() {
  if (quizIndex < quizQuestions.length - 1) { quizIndex++; renderQuizQuestion(); }
}

function exitQuizToLobby(fromPop = false) {
  clearInterval(quizTimerInterval);
  if (!fromPop) removeOverlayHistory('mockQuiz');
  document.getElementById('mockQuizView').classList.add('hidden');
  document.getElementById('mockResultView').classList.add('hidden');
  document.getElementById('mockLobbyView').classList.remove('hidden');
  renderPastResults();
}

async function submitMockQuiz() {
  clearInterval(quizTimerInterval);
  let correct = 0;
  const letters = ['A', 'B', 'C', 'D'];

  const reviewHtml = quizQuestions.map((q, i) => {
    const opts = q.options || [];
    const ansIdx = q.answer || 0;
    const userIdx = quizAnswers[i];
    const isRight = userIdx === ansIdx;
    if (isRight) correct++;
    return `
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border ${isRight ? 'border-emerald-300 dark:border-emerald-500/40' : 'border-rose-300 dark:border-rose-500/40'} space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="text-xs font-bold leading-snug">${i + 1}. ${esc(q.question)}</div>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold flex-shrink-0 ${isRight ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${isRight ? 'Correct' : 'Wrong'}</span>
        </div>
        <div class="text-[11px] text-slate-600 dark:text-slate-400">
          Your Answer: <strong class="${isRight ? 'text-emerald-600' : 'text-rose-600'}">${userIdx !== undefined ? `${letters[userIdx]}. ${esc(opts[userIdx])}` : 'Not answered'}</strong>
        </div>
        ${!isRight ? `<div class="text-[11px] text-emerald-700 dark:text-emerald-400">Correct Answer: <strong>${letters[ansIdx]}. ${esc(opts[ansIdx] || '')}</strong></div>` : ''}
        ${q.explanation ? `<div class="text-[11px] text-slate-500 pt-1">${esc(q.explanation)}</div>` : ''}
      </div>
    `;
  }).join('');

  const total = quizQuestions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;

  document.getElementById('mockQuizView').classList.add('hidden');
  document.getElementById('mockResultView').classList.remove('hidden');
  document.getElementById('resPercentText').textContent = percent + '%';
  document.getElementById('resScoreLine').textContent = `${correct} / ${total} Correct • Time: ${fmtTime(quizSeconds)}`;
  document.getElementById('resStudentLine').textContent = `${displayName()} (+91 ${displayPhone()}) • ${quizSubject}`;
  document.getElementById('resReviewList').innerHTML = reviewHtml;

  const entry = {
    fullName: displayName(),
    phone: displayPhone(),
    subject: quizSubject,
    score: correct,
    total,
    percent,
    timeSec: quizSeconds,
    createdAt: Date.now()
  };

  HSLC.localResults.unshift(entry);
  HSLC.localResults = HSLC.localResults.slice(0, 30);
  lsSet('hslc_local_results', HSLC.localResults);

  rtdbPost('results', entry).catch(() => {});
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPastResults() {
  const wrap = document.getElementById('pastResultsList');
  if (!wrap) return;
  if (!HSLC.localResults.length) {
    wrap.innerHTML = `<div class="text-xs text-slate-500">No mock tests attempted on this device yet.</div>`;
    return;
  }
  wrap.innerHTML = HSLC.localResults.slice(0, 6).map(r => `
    <div class="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs">
      <div class="min-w-0">
        <div class="font-bold truncate">${esc(r.subject)}</div>
        <div class="text-[11px] text-slate-500">${fmtDateShort(r.createdAt)} • ${fmtTime(r.timeSec || 0)}</div>
      </div>
      <div class="px-2.5 py-1 rounded-lg font-extrabold ${r.percent >= 70 ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}">
        ${r.score}/${r.total} (${r.percent}%)
      </div>
    </div>
  `).join('');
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
window.onIdentityReady = () => { updateIdentityUI(); };

document.addEventListener('DOMContentLoaded', () => {
  loadMockTestsData(false);
});

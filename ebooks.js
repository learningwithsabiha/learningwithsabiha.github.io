// ==================== JSON EBOOK LIBRARY & IN-APP READER (ebooks.js) ====================
let allEbooks = [];
let activeEbookSubject = 'All';
let activeEbook = null;
let readerFontSize = lsGet('hslc_reader_font', 15);

async function loadEbooksData(showMsg = false) {
  try {
    const obj = await rtdbGet('ebooks');
    allEbooks = obj && typeof obj === 'object'
      ? Object.entries(obj).map(([id, v]) => ({ id, ...v })).filter(Boolean).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      : [];
    renderEbookSubjectChips();
    renderEbooksGrid();
    if (showMsg) showToast('eBooks synced!');
  } catch {
    const countEl = document.getElementById('ebooksCountLabel');
    if (countEl) countEl.textContent = 'Connection error';
    const grid = document.getElementById('ebooksGrid');
    if (grid) {
      grid.innerHTML = `
        <div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 text-center space-y-3">
          <div class="text-xs font-semibold text-rose-500">Could not load eBooks. Check your internet connection.</div>
          <button type="button" onclick="loadEbooksData(true)" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">↻ Retry Loading</button>
        </div>`;
    }
    if (showMsg) showToast('Could not load eBooks.');
  }
}

function renderEbookSubjectChips() {
  const wrap = document.getElementById('ebookSubjectChips');
  if (!wrap) return;
  const subjects = ['All', ...new Set(allEbooks.map(b => (b.subject || 'General').trim()).filter(Boolean))];
  wrap.innerHTML = subjects.map(s => `
    <button type="button" onclick="setEbookSubject('${escJs(s)}')" class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${activeEbookSubject === s
      ? 'bg-emerald-600 text-white shadow-sm'
      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400'}">${esc(s)}</button>
  `).join('');
}

function setEbookSubject(subj) {
  activeEbookSubject = subj;
  renderEbookSubjectChips();
  renderEbooksGrid();
}

function getNormalizedChapters(book) {
  if (!book) return [];
  if (Array.isArray(book.chapters) && book.chapters.length) return book.chapters;
  if (book.jsonContent) {
    try {
      const parsed = typeof book.jsonContent === 'string' ? JSON.parse(book.jsonContent) : book.jsonContent;
      if (Array.isArray(parsed.chapters)) return parsed.chapters;
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  return [];
}

function renderEbooksGrid() {
  const grid = document.getElementById('ebooksGrid');
  const q = (document.getElementById('ebookSearchInput')?.value || '').trim().toLowerCase();
  const list = allEbooks.filter(b => {
    const subjOk = activeEbookSubject === 'All' || (b.subject || 'General').trim() === activeEbookSubject;
    const qOk = !q || (b.title || '').toLowerCase().includes(q) || (b.subject || '').toLowerCase().includes(q) || (b.summary || b.description || '').toLowerCase().includes(q);
    return subjOk && qOk;
  });

  const countEl = document.getElementById('ebooksCountLabel');
  if (countEl) countEl.textContent = `${list.length} eBook${list.length === 1 ? '' : 's'}`;

  if (!list.length) {
    grid.innerHTML = `<div class="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">No eBooks published yet. Study notes &amp; eBooks will appear here.</div>`;
    return;
  }

  grid.innerHTML = list.map((b, i) => {
    const chapters = getNormalizedChapters(b);
    const isJsonBook = chapters.length > 0 || b.type === 'json';
    const extUrl = b.url || b.pdfUrl || b.link || '#';
    return `
      <article class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-emerald-400 transition flex flex-col justify-between gap-4 anim-card" style="animation-delay:${i * 25}ms">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">${esc(b.subject || 'Class 10')}</span>
            <span class="px-2 py-0.5 rounded-md ${isJsonBook ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'} text-[10px] font-bold">
              ${isJsonBook ? `📖 ${chapters.length} Chapter${chapters.length === 1 ? '' : 's'}` : '📄 External PDF'}
            </span>
          </div>
          <h3 class="font-extrabold font-display text-base leading-snug">${esc(b.title || 'Untitled eBook')}</h3>
          ${(b.summary || b.description) ? `<p class="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">${esc(b.summary || b.description)}</p>` : ''}
          <div class="text-[11px] text-slate-400 font-medium">By ${esc(b.author || 'Sabiha Farhin Laskar')} • ${fmtDateShort(b.createdAt) || 'HSLC 2027'}</div>
        </div>
        <div>
          ${isJsonBook
            ? `<button type="button" onclick="openEbookReader('${escJs(b.id)}')" class="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition">Read Inside App →</button>`
            : `<a href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer" class="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition">Open PDF Link ↗</a>`}
        </div>
      </article>
    `;
  }).join('');
}

function openEbookReader(id) {
  const book = allEbooks.find(b => b.id === id);
  if (!book) return;
  activeEbook = book;
  document.getElementById('readerBookTitle').textContent = book.title || 'eBook';
  document.getElementById('readerBookMeta').textContent = `${book.subject || 'Class 10'} • By ${book.author || 'Sabiha Farhin Laskar'}`;
  document.getElementById('readerSearchInput').value = '';
  renderReaderBody();
  document.getElementById('ebookReaderModal').classList.remove('hidden');
  pushOverlayHistory('ebookReader', () => closeEbookReader(true));
  updateBodyScrollLock();
}

function closeEbookReader(fromPop = false) {
  document.getElementById('ebookReaderModal').classList.add('hidden');
  activeEbook = null;
  if (!fromPop) removeOverlayHistory('ebookReader');
  updateBodyScrollLock();
}

function adjustReaderFont(delta) {
  readerFontSize = Math.max(13, Math.min(22, readerFontSize + delta));
  lsSet('hslc_reader_font', readerFontSize);
  const body = document.getElementById('readerContentArea');
  if (body) body.style.fontSize = readerFontSize + 'px';
}

function renderReaderBody() {
  if (!activeEbook) return;
  const chapters = getNormalizedChapters(activeEbook);
  const q = (document.getElementById('readerSearchInput')?.value || '').trim().toLowerCase();
  const tocEl = document.getElementById('readerChapterPills');
  const bodyEl = document.getElementById('readerContentArea');
  bodyEl.style.fontSize = readerFontSize + 'px';

  tocEl.innerHTML = chapters.map((ch, idx) => `
    <a href="#ebook-ch-${idx}" class="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-[11px] font-bold whitespace-nowrap transition">
      ${idx + 1}. ${esc(ch.heading || ch.title || 'Section ' + (idx + 1))}
    </a>
  `).join('');

  const filtered = chapters.map((ch, idx) => ({ ch, idx })).filter(({ ch }) => !q || JSON.stringify(ch).toLowerCase().includes(q));

  if (!filtered.length) {
    bodyEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">No matching text found in this eBook.</div>`;
    return;
  }

  bodyEl.innerHTML = filtered.map(({ ch, idx }) => {
    const paragraphs = Array.isArray(ch.paragraphs)
      ? ch.paragraphs
      : (ch.content ? String(ch.content).split(/\n\n+/) : []);
    const keyPoints = Array.isArray(ch.keyPoints) ? ch.keyPoints : (Array.isArray(ch.points) ? ch.points : []);
    const qaList = Array.isArray(ch.qa) ? ch.qa : (Array.isArray(ch.questions) ? ch.questions : []);

    return `
      <section id="ebook-ch-${idx}" class="p-4 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div class="flex items-center gap-2.5">
          <span class="w-7 h-7 rounded-lg bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0">${idx + 1}</span>
          <h3 class="font-extrabold font-display text-lg leading-snug">${esc(ch.heading || ch.title || 'Chapter ' + (idx + 1))}</h3>
        </div>
        ${paragraphs.map(p => `<p class="leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">${esc(p)}</p>`).join('')}
        ${keyPoints.length ? `
          <div class="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 space-y-2">
            <div class="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Key Exam Points</div>
            <ul class="list-disc pl-5 space-y-1.5 text-slate-800 dark:text-slate-200">
              ${keyPoints.map(pt => `<li class="leading-relaxed">${esc(pt)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
        ${qaList.length ? `
          <div class="space-y-2.5 pt-1">
            <div class="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Important Q&amp;A</div>
            ${qaList.map((item, qi) => `
              <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div class="font-bold text-slate-900 dark:text-white">Q${qi + 1}. ${esc(item.q || item.question || '')}</div>
                <div class="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line"><span class="font-bold text-emerald-600 dark:text-emerald-400">Ans:</span> ${esc(item.a || item.answer || '')}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </section>
    `;
  }).join('');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.getElementById('ebookReaderModal').classList.contains('hidden')) {
    closeEbookReader();
  }
});

window.onManualRefresh = () => { syncSiteConfig(false); loadEbooksData(true); };

document.addEventListener('DOMContentLoaded', () => {
  loadEbooksData(false);
});

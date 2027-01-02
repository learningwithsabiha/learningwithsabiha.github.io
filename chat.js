// ==================== DITTO WHATSAPP GROUP CHAT + REPLIES & REACTIONS (chat.js) ====================
let waMessages = [];
let waPendingLocal = [];
let waMemberCount = 0;
let waReplyTarget = null;
let waOpenReactId = null;

const WA_REACT_EMOJIS = ['👍', '❤️', '🔥', '😂'];
const SENDER_COLORS = [
  '#0284c7', '#7c3aed', '#db2777', '#d97706', '#059669',
  '#dc2626', '#2563eb', '#9333ea', '#0d9488', '#ea580c'
];

function colorForSender(seed) {
  let hash = 0;
  const s = String(seed || 'student');
  for (let i = 0; i < s.length; i++) hash = ((hash << 5) - hash) + s.charCodeAt(i);
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
}

function getDateLabel(ts) {
  if (!ts) return 'TODAY';
  const d = new Date(ts);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - msgDay) / 86400000);
  if (diffDays === 0) return 'TODAY';
  if (diffDays === 1) return 'YESTERDAY';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
}

function tickSvg(status) {
  if (status === 'sending') {
    return `<svg class="w-3.5 h-3.5 opacity-70" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7v5l3 2"/></svg>`;
  }
  if (status === 'sent') {
    return `<svg class="w-4 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>`;
  }
  return `<svg class="w-4 h-3.5 text-[#53bdeb]" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2 13l4 4L16 7"/><path stroke-linecap="round" stroke-linejoin="round" d="M8 13l4 4L22 7"/></svg>`;
}

function markChatSeen() {
  try {
    const latestTs = waMessages.length
      ? Math.max(...waMessages.map(m => Number(m.createdAt) || 0), Date.now())
      : Date.now();
    localStorage.setItem('hslc_chat_last_seen', String(latestTs));
    document.querySelectorAll('.chat-unread-badge').forEach(b => b.classList.add('hidden'));
  } catch {}
}

window.onSiteConfigApplied = function (c) {
  const allowChat = c.allowStudentChat !== false;
  const form = document.getElementById('waComposerForm');
  const ro = document.getElementById('waReadOnlyBar');
  if (form) form.classList.toggle('hidden', !allowChat);
  if (ro) ro.classList.toggle('hidden', allowChat);
  if (c.educatorName) {
    const el = document.getElementById('giEducatorName');
    if (el) el.textContent = c.educatorName;
  }
  if (c.educatorQualification) {
    const el = document.getElementById('giEducatorQual');
    if (el) el.textContent = c.educatorQualification;
  }
};

function replyToMsg(id, name, text) {
  waReplyTarget = { id, fullName: name || 'Student', text: String(text || '').slice(0, 140) };
  const bar = document.getElementById('waReplyBar');
  const rn = document.getElementById('waReplyName');
  const rt = document.getElementById('waReplyText');
  if (rn) rn.textContent = waReplyTarget.fullName;
  if (rt) rt.textContent = waReplyTarget.text;
  if (bar) bar.classList.remove('hidden');
  waOpenReactId = null;
  hapticTap(10);
  const input = document.getElementById('waMessageInput');
  if (input) input.focus();
  renderWhatsAppChat(false);
}

function clearWaReply() {
  waReplyTarget = null;
  const bar = document.getElementById('waReplyBar');
  if (bar) bar.classList.add('hidden');
}

function toggleReactPicker(id) {
  waOpenReactId = (waOpenReactId === id) ? null : id;
  hapticTap(8);
  renderWhatsAppChat(false);
}

async function toggleReaction(msgId, emoji) {
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  const myPhone = displayPhone();
  if (!myPhone || !msgId || msgId.startsWith('tmp_')) return;

  const msg = waMessages.find(m => m.id === msgId);
  if (!msg) return;
  if (!msg.reactions || typeof msg.reactions !== 'object') msg.reactions = {};
  if (!msg.reactions[emoji] || typeof msg.reactions[emoji] !== 'object') msg.reactions[emoji] = {};

  const already = !!msg.reactions[emoji][myPhone];
  if (already) {
    delete msg.reactions[emoji][myPhone];
  } else {
    msg.reactions[emoji][myPhone] = true;
  }
  waOpenReactId = null;
  hapticTap(10);
  renderWhatsAppChat(false);

  const safeEmoji = encodeURIComponent(emoji);
  const path = `publicChat/${msgId}/reactions/${safeEmoji}/${myPhone}`;
  try {
    if (already) {
      await rtdbDelete(path);
    } else {
      await rtdbPut(path, true);
    }
  } catch {
    showToast('Could not save reaction.');
    syncWhatsAppChat(false, false);
  }
}

function renderReactionsHtml(m, isMine) {
  const rx = m.reactions && typeof m.reactions === 'object' ? m.reactions : null;
  if (!rx) return '';
  const myPhone = displayPhone();
  const pills = [];
  Object.entries(rx).forEach(([emojiKey, usersObj]) => {
    if (!usersObj || typeof usersObj !== 'object') return;
    const count = Object.values(usersObj).filter(Boolean).length;
    if (!count) return;
    const emoji = decodeURIComponent(emojiKey);
    const mine = myPhone && !!usersObj[myPhone];
    pills.push(
      `<button type="button" onclick="toggleReaction('${escJs(m.id)}','${escJs(emoji)}')" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-bold border transition active:scale-90 ${mine ? 'bg-emerald-50 dark:bg-emerald-950/60 border-[#00a884] text-[#008069] dark:text-[#25d366]' : 'bg-white/95 dark:bg-[#1f2c34] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}"><span>${esc(emoji)}</span><span>${count > 1 ? count : ''}</span></button>`
    );
  });
  if (!pills.length) return '';
  return `<div class="flex flex-wrap gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}">${pills.join('')}</div>`;
}

function renderReactBarHtml(m) {
  if (m._pending || waOpenReactId !== m.id) return '';
  return `
    <div class="flex items-center gap-1 mt-1.5 px-1.5 py-1 rounded-full bg-white dark:bg-[#233138] border border-slate-200 dark:border-slate-700 shadow-lg w-fit pop-in">
      ${WA_REACT_EMOJIS.map(em => `<button type="button" onclick="toggleReaction('${escJs(m.id)}','${escJs(em)}')" class="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-base transition active:scale-75">${em}</button>`).join('')}
      <button type="button" onclick="replyToMsg('${escJs(m.id)}','${escJs(m.fullName || 'Student')}','${escJs(String(m.text || '').replace(/\n/g, ' '))}')" class="px-2 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/50 text-[#008069] dark:text-[#25d366] text-[10.5px] font-extrabold active:scale-95">Reply</button>
    </div>`;
}

function attachSwipeToReply(feed) {
  if (!feed || feed._swipeBound) return;
  feed._swipeBound = true;
  let startX = 0, startY = 0, activeBubble = null, activeRow = null;

  feed.addEventListener('touchstart', (e) => {
    const row = e.target.closest('[data-wa-id]');
    if (!row) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    activeRow = row;
    activeBubble = row.querySelector('.wa-bubble');
  }, { passive: true });

  feed.addEventListener('touchmove', (e) => {
    if (!activeBubble || !activeRow) return;
    const dx = e.touches[0].clientX - startX;
    const dy = Math.abs(e.touches[0].clientY - startY);
    if (dx > 8 && dy < 32 && dx < 72) {
      activeBubble.style.transform = `translateX(${dx * 0.7}px)`;
    }
  }, { passive: true });

  feed.addEventListener('touchend', (e) => {
    if (!activeBubble || !activeRow) return;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = Math.abs(e.changedTouches[0].clientY - startY);
    activeBubble.style.transform = '';
    if (dx > 48 && dy < 36) {
      replyToMsg(
        activeRow.getAttribute('data-wa-id'),
        activeRow.getAttribute('data-wa-name'),
        activeRow.getAttribute('data-wa-text')
      );
    }
    activeBubble = null;
    activeRow = null;
  }, { passive: true });
}

async function syncWhatsAppChat(showMsg = false, forceScroll = false) {
  try {
    const [chatObj, regObj] = await Promise.all([
      rtdbGet('publicChat').catch(() => null),
      rtdbGet('phoneRegistry').catch(() => null)
    ]);
    waMessages = chatObj && typeof chatObj === 'object'
      ? Object.entries(chatObj).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      : [];
    waMemberCount = regObj && typeof regObj === 'object' ? Object.keys(regObj).length : 0;

    const subEl = document.getElementById('waGroupSubtitle');
    if (subEl) {
      const edu = (HSLC.siteConfig && HSLC.siteConfig.educatorName) || 'Sabiha Farhin Laskar';
      subEl.textContent = waMemberCount > 0
        ? `${edu}, You & ${waMemberCount} student${waMemberCount === 1 ? '' : 's'}`
        : `${edu}, You • Class 10 Study Group`;
    }
    const giMembers = document.getElementById('giMemberCount');
    if (giMembers) giMembers.textContent = `${waMemberCount + 1} participants (Educator + Students)`;

    markChatSeen();
    renderWhatsAppChat(forceScroll);
    if (showMsg) showToast('Chat synced!');
  } catch {
    if (showMsg) showToast('Could not sync chat.');
  }
}

function renderWhatsAppChat(forceScroll = false) {
  const feed = document.getElementById('waChatMessages');
  if (!feed) return;
  attachSwipeToReply(feed);

  const pinnedBar = document.getElementById('waPinnedBar');
  const pinned = waMessages.filter(m => m.pinned);

  if (pinned.length && pinnedBar) {
    const latestPin = pinned[pinned.length - 1];
    pinnedBar.classList.remove('hidden');
    const pt = document.getElementById('waPinnedText');
    if (pt) pt.textContent = `${latestPin.fullName || 'Educator'}: ${latestPin.text}`;
  } else if (pinnedBar) {
    pinnedBar.classList.add('hidden');
  }

  const combined = [...waMessages, ...waPendingLocal];
  if (!combined.length) {
    feed.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
        <img src="group-dp.jpg" alt="Group DP" class="w-16 h-16 rounded-full object-cover shadow-md ring-2 ring-[#00a884]/40" />
        <div class="px-4 py-2 rounded-xl bg-white/90 dark:bg-[#182229] text-xs font-semibold text-slate-600 dark:text-slate-300 shadow-sm max-w-xs">
          Messages in this HSLC 2027 Study Group are visible to your educator and classmates. Say hello or ask a doubt!
        </div>
      </div>`;
    return;
  }

  const wasNearBottom = (feed.scrollHeight - feed.scrollTop - feed.clientHeight) < 120;
  const myPhone = displayPhone();
  let lastDate = '';
  let html = '';

  combined.forEach(m => {
    const dateLbl = getDateLabel(m.createdAt);
    if (dateLbl !== lastDate) {
      lastDate = dateLbl;
      html += `<div class="flex justify-center my-2"><span class="wa-date-pill">${esc(dateLbl)}</span></div>`;
    }

    const isAdmin = !!m.isAdmin;
    const isMine = !isAdmin && ((myPhone && m.phone === myPhone) || m.deviceId === HSLC.deviceId);
    const senderColor = isAdmin ? '#00a884' : colorForSender(m.phone || m.fullName);
    const tickState = m._pending ? 'sending' : 'delivered';
    const maskedPhone = m.phone ? `+91 ${String(m.phone).slice(0, 2)}••••${String(m.phone).slice(-4)}` : '';
    const replyQuoteHtml = m.replyTo && m.replyTo.text
      ? `<div class="mb-1.5 px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 border-l-[3px] border-[#00a884] text-[11.5px]">
          <div class="font-extrabold text-[#008069] dark:text-[#25d366] truncate">${esc(m.replyTo.fullName || 'Student')}</div>
          <div class="text-slate-600 dark:text-slate-300 truncate">${esc(m.replyTo.text)}</div>
        </div>`
      : '';
    const safeTextAttr = esc(String(m.text || '').replace(/\n/g, ' ').slice(0, 140));
    const safeNameAttr = esc(m.fullName || 'Student');

    if (isMine) {
      html += `
        <div class="flex flex-col items-end px-2 sm:px-4" data-wa-id="${esc(m.id)}" data-wa-name="${safeNameAttr}" data-wa-text="${safeTextAttr}">
          <div class="wa-bubble wa-bubble-out transition-transform duration-150">
            ${replyQuoteHtml}
            <div class="text-[13.5px] leading-snug whitespace-pre-wrap">${esc(m.text)}</div>
            <div class="flex items-center justify-end gap-2 mt-1">
              ${!m._pending ? `
                <button type="button" onclick="toggleReactPicker('${escJs(m.id)}')" class="text-[10px] font-bold text-[#008069]/80 dark:text-[#25d366]/80 hover:underline">React</button>
                <button type="button" onclick="replyToMsg('${escJs(m.id)}','${escJs(m.fullName || 'You')}','${escJs(String(m.text || '').replace(/\n/g, ' '))}')" class="text-[10px] font-bold text-[#008069]/80 dark:text-[#25d366]/80 hover:underline">Reply</button>
                <button type="button" onclick="deleteMyWaMsg('${escJs(m.id)}')" class="text-[10px] font-semibold text-rose-600/80 dark:text-rose-300/80 hover:underline mr-auto">Delete</button>
              ` : ''}
              <span class="wa-meta !float-none !m-0">
                <span>${esc(fmtChatTime(m.createdAt))}</span>
                ${tickSvg(tickState)}
              </span>
            </div>
          </div>
          ${renderReactionsHtml(m, true)}
          ${renderReactBarHtml(m)}
        </div>`;
    } else {
      html += `
        <div class="flex justify-start items-start gap-2 px-2 sm:px-4" data-wa-id="${esc(m.id)}" data-wa-name="${safeNameAttr}" data-wa-text="${safeTextAttr}">
          <div class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white flex-shrink-0 mt-0.5 shadow-sm" style="background:${senderColor}">
            ${esc(getFirstLetter(m.fullName || (isAdmin ? 'E' : 'S')))}
          </div>
          <div class="min-w-0 max-w-[84%] sm:max-w-[74%]">
            <div class="wa-bubble wa-bubble-in !max-w-full transition-transform duration-150 ${isAdmin ? 'wa-bubble-admin' : ''}">
              <div class="flex items-center justify-between gap-2 mb-0.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-[12px] font-extrabold truncate" style="color:${senderColor}">${esc(m.fullName || 'Student')}</span>
                  ${isAdmin ? `<span class="px-1.5 py-0.5 rounded bg-[#00a884] text-white text-[9px] font-extrabold uppercase tracking-wide flex-shrink-0">Admin</span>` : ''}
                </div>
                ${!isAdmin && maskedPhone ? `<span class="text-[10px] text-slate-400 font-mono flex-shrink-0">${esc(maskedPhone)}</span>` : ''}
              </div>
              ${replyQuoteHtml}
              <div class="text-[13.5px] leading-snug whitespace-pre-wrap">${esc(m.text)}</div>
              <div class="flex items-center justify-between gap-3 mt-1">
                <div class="flex items-center gap-2.5">
                  <button type="button" onclick="toggleReactPicker('${escJs(m.id)}')" class="text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-[#008069]">React</button>
                  <button type="button" onclick="replyToMsg('${escJs(m.id)}','${escJs(m.fullName || 'Student')}','${escJs(String(m.text || '').replace(/\n/g, ' '))}')" class="text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-[#008069]">Reply</button>
                </div>
                <span class="wa-meta !float-none !m-0">${esc(fmtChatTime(m.createdAt))}</span>
              </div>
            </div>
            ${renderReactionsHtml(m, false)}
            ${renderReactBarHtml(m)}
          </div>
        </div>`;
    }
  });

  feed.innerHTML = html;
  if (forceScroll || wasNearBottom) {
    feed.scrollTop = feed.scrollHeight;
  }
}

async function sendWaMessage(e) {
  e.preventDefault();
  if (!HSLC.identity || !HSLC.identity.phone) { showIdentityGate(); return; }
  const input = document.getElementById('waMessageInput');
  const text = input.value.trim();
  if (!text) return;

  const btn = document.getElementById('waSendBtn');
  btn.disabled = true;
  input.value = '';
  hapticTap(10);

  const tempId = 'tmp_' + Date.now();
  const payload = {
    deviceId: HSLC.deviceId,
    phone: HSLC.identity.phone,
    fullName: displayName(),
    text,
    createdAt: Date.now(),
    isAdmin: false,
    pinned: false
  };
  if (waReplyTarget) {
    payload.replyTo = {
      id: waReplyTarget.id,
      fullName: waReplyTarget.fullName,
      text: waReplyTarget.text
    };
  }
  clearWaReply();

  waPendingLocal.push({ id: tempId, _pending: true, ...payload });
  renderWhatsAppChat(true);

  try {
    await rtdbPost('publicChat', payload);
    if (typeof awardXp === 'function') awardXp(5, 'Asked in Study Group');
    waPendingLocal = waPendingLocal.filter(x => x.id !== tempId);
    await syncWhatsAppChat(false, true);
  } catch {
    waPendingLocal = waPendingLocal.filter(x => x.id !== tempId);
    renderWhatsAppChat(false);
    input.value = text;
    showToast('Failed to send message. Check internet.');
  } finally {
    btn.disabled = false;
    input.focus();
  }
}

async function deleteMyWaMsg(id) {
  if (!confirm('Delete this message for everyone?')) return;
  try {
    await rtdbDelete('publicChat/' + id);
    await syncWhatsAppChat(false, false);
    showToast('Message deleted');
  } catch {
    showToast('Could not delete message.');
  }
}

function openGroupInfoModal() {
  document.getElementById('groupInfoModal').classList.remove('hidden');
  pushOverlayHistory('groupInfo', () => closeGroupInfoModal(true));
}
function closeGroupInfoModal(fromPop = false) {
  document.getElementById('groupInfoModal').classList.add('hidden');
  if (!fromPop) removeOverlayHistory('groupInfo');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (waOpenReactId) { waOpenReactId = null; renderWhatsAppChat(false); }
    const gi = document.getElementById('groupInfoModal');
    if (gi && !gi.classList.contains('hidden')) closeGroupInfoModal();
  }
});

window.onIdentityReady = () => { syncWhatsAppChat(false, true); };

document.addEventListener('DOMContentLoaded', () => {
  markChatSeen();
  syncWhatsAppChat(false, true);
  setInterval(() => syncWhatsAppChat(false, false), 5000);
});

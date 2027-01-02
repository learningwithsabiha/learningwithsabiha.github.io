// ==================== DITTO WHATSAPP GROUP CHAT (chat.js) ====================
let waMessages = [];
let waPendingLocal = [];
let waMemberCount = 0;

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
  // Double blue ticks (delivered / seen in group)
  return `<svg class="w-4 h-3.5 text-[#53bdeb]" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2 13l4 4L16 7"/><path stroke-linecap="round" stroke-linejoin="round" d="M8 13l4 4L22 7"/></svg>`;
}

window.onSiteConfigApplied = function (c) {
  const allowChat = c.allowStudentChat !== false;
  document.getElementById('waComposerForm').classList.toggle('hidden', !allowChat);
  document.getElementById('waReadOnlyBar').classList.toggle('hidden', allowChat);
  if (c.educatorName) {
    const el = document.getElementById('giEducatorName');
    if (el) el.textContent = c.educatorName;
  }
  if (c.educatorQualification) {
    const el = document.getElementById('giEducatorQual');
    if (el) el.textContent = c.educatorQualification;
  }
};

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

    renderWhatsAppChat(forceScroll);
    if (showMsg) showToast('Chat synced!');
  } catch {
    if (showMsg) showToast('Could not sync chat.');
  }
}

function renderWhatsAppChat(forceScroll = false) {
  const feed = document.getElementById('waChatMessages');
  const pinnedBar = document.getElementById('waPinnedBar');
  const pinned = waMessages.filter(m => m.pinned);

  if (pinned.length) {
    const latestPin = pinned[pinned.length - 1];
    pinnedBar.classList.remove('hidden');
    document.getElementById('waPinnedText').textContent = `${latestPin.fullName || 'Educator'}: ${latestPin.text}`;
  } else {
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

    if (isMine) {
      html += `
        <div class="flex justify-end px-2 sm:px-4">
          <div class="wa-bubble wa-bubble-out">
            <div class="text-[13.5px] leading-snug whitespace-pre-wrap">${esc(m.text)}</div>
            <div class="flex items-center justify-end gap-2 mt-1">
              ${!m._pending ? `<button type="button" onclick="deleteMyWaMsg('${escJs(m.id)}')" class="text-[10px] font-semibold text-rose-600/80 dark:text-rose-300/80 hover:underline mr-auto">Delete</button>` : ''}
              <span class="wa-meta !float-none !m-0">
                <span>${esc(fmtChatTime(m.createdAt))}</span>
                ${tickSvg(tickState)}
              </span>
            </div>
          </div>
        </div>`;
    } else {
      html += `
        <div class="flex justify-start items-start gap-2 px-2 sm:px-4">
          <div class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white flex-shrink-0 mt-0.5 shadow-sm" style="background:${senderColor}">
            ${esc(getFirstLetter(m.fullName || (isAdmin ? 'E' : 'S')))}
          </div>
          <div class="wa-bubble wa-bubble-in ${isAdmin ? 'wa-bubble-admin' : ''}">
            <div class="flex items-center justify-between gap-2 mb-0.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-[12px] font-extrabold truncate" style="color:${senderColor}">${esc(m.fullName || 'Student')}</span>
                ${isAdmin ? `<span class="px-1.5 py-0.5 rounded bg-[#00a884] text-white text-[9px] font-extrabold uppercase tracking-wide flex-shrink-0">Admin</span>` : ''}
              </div>
              ${!isAdmin && maskedPhone ? `<span class="text-[10px] text-slate-400 font-mono flex-shrink-0">${esc(maskedPhone)}</span>` : ''}
            </div>
            <div class="text-[13.5px] leading-snug whitespace-pre-wrap">${esc(m.text)}<span class="wa-meta">${esc(fmtChatTime(m.createdAt))}</span></div>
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

  waPendingLocal.push({ id: tempId, _pending: true, ...payload });
  renderWhatsAppChat(true);

  try {
    await rtdbPost('publicChat', payload);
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
  if (e.key === 'Escape' && !document.getElementById('groupInfoModal').classList.contains('hidden')) {
    closeGroupInfoModal();
  }
});

window.onIdentityReady = () => { syncWhatsAppChat(false, true); };

document.addEventListener('DOMContentLoaded', () => {
  syncWhatsAppChat(false, true);
  setInterval(() => syncWhatsAppChat(false, false), 5000);
});

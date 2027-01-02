// ==================== CONTACT / MORE PAGE + SAVED BOOKMARKS (contact.js) ====================
window.renderContactProfile = function () {
  const name = displayName();
  const phone = displayPhone();
  const school = (HSLC.identity && HSLC.identity.school) || 'ASSEB Class 10';
  document.getElementById('moreAvatar').textContent = getFirstLetter(name);
  document.getElementById('moreFullName').textContent = name;
  document.getElementById('moreClassInfo').textContent = `${school}${phone ? ' • +91 ' + phone : ''}`;
  document.getElementById('moreStatsLine').textContent = `${HSLC.localResults.length} mock test${HSLC.localResults.length === 1 ? '' : 's'} saved on this device`;
  if (typeof renderBookmarksListInto === 'function') {
    renderBookmarksListInto('moreBookmarksList');
  }
};

window.onIdentityReady = function () {
  window.renderContactProfile();
};

window.onSiteConfigApplied = function (c) {
  if (c.educatorName) {
    document.getElementById('contactEduName').textContent = c.educatorName;
    document.getElementById('footerEducatorCredit').textContent = c.educatorName;
  }
  if (c.educatorRole) document.getElementById('contactEduRole').textContent = c.educatorRole;
  if (c.educatorQualification) document.getElementById('contactEduQual').textContent = c.educatorQualification;
  if (c.footerText) document.getElementById('footerCopyrightText').textContent = c.footerText;
  if (c.educatorPhone) {
    const cleanTel = c.educatorPhone.replace(/\s+/g, '');
    document.getElementById('linkEduPhone').href = 'tel:' + cleanTel;
    document.getElementById('txtEduPhone').textContent = 'Call: ' + c.educatorPhone;
  }
  if (c.educatorWa) {
    const cleanWa = c.educatorWa.replace(/[^0-9]/g, '');
    document.getElementById('linkEduWa').href = 'https://wa.me/' + cleanWa;
    document.getElementById('txtEduWa').textContent = 'WhatsApp: +' + cleanWa;
  }
  if (c.educatorIg) {
    const cleanIg = c.educatorIg.replace(/^@/, '');
    document.getElementById('linkEduIg').href = 'https://instagram.com/' + cleanIg;
    document.getElementById('txtEduIg').textContent = 'Instagram: @' + cleanIg;
  }
  if (c.educatorEmail) {
    document.getElementById('linkEduEmail').href = 'mailto:' + c.educatorEmail;
    document.getElementById('txtEduEmail').textContent = 'Email: ' + c.educatorEmail;
  }
};

function openProtectedDevPhoto() {
  const modal = document.getElementById('devPhotoModal');
  const canvas = document.getElementById('devPhotoCanvas');
  const ctx = canvas.getContext('2d');
  const srcImg = document.getElementById('devThumbImg');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    canvas.width = img.naturalWidth || 600;
    canvas.height = img.naturalHeight || 600;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  };
  img.src = srcImg.getAttribute('src') || 'profile.jpg';
  modal.classList.remove('hidden');
  pushOverlayHistory('devPhoto', () => closeProtectedDevPhoto(true));
  updateBodyScrollLock();
}
function closeProtectedDevPhoto(fromPop = false) {
  document.getElementById('devPhotoModal').classList.add('hidden');
  if (!fromPop) removeOverlayHistory('devPhoto');
  updateBodyScrollLock();
}

document.addEventListener('DOMContentLoaded', () => {
  if (typeof renderBookmarksListInto === 'function') {
    renderBookmarksListInto('moreBookmarksList');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.getElementById('devPhotoModal').classList.contains('hidden')) {
    closeProtectedDevPhoto();
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'PrintScreen' && !document.getElementById('devPhotoModal').classList.contains('hidden')) {
    const w = document.getElementById('devCanvasWrap');
    w.style.filter = 'blur(26px)';
    setTimeout(() => { w.style.filter = ''; }, 1800);
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.getElementById('devPhotoModal').classList.contains('hidden')) {
    document.getElementById('devCanvasWrap').style.filter = document.hidden ? 'blur(26px)' : '';
  }
});

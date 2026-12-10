/**
 * script.js — AI Flix Cameroon
 * Shared utilities: navigation, dark mode, auth, toasts,
 * watch progress helpers, favorites, language, wallet.
 *
 * RULE: Never hardcode price / credits / admin email here.
 * All business values live in config.js -> window.APP_CONFIG
 * config.js MUST be loaded BEFORE this file.
 *
 * FIX: Do NOT use `const CFG` — supabase.js already used CFG and crashed.
 * This file uses APP_CFG only.
 */

var APP_CFG = window.APP_CONFIG || {
  CURRENCY: 'FCFA',
  ADMIN_EMAIL: 'michaeljuniorbrice@gmail.com',
  ADMIN_WHATSAPP: '237683329891',
  CREDIT_VALUE_FCFA: 100,
  CREDITS_PER_TOPUP: 5,
  TOPUP_AMOUNT_FCFA: 500,
  FILM_PRICE_CREDITS: 1,
  FAPSHI_LINK: 'https://pay.fapshi.com/12619318',
  FREE_PART_NUMBER: 1,
};
window.APP_CONFIG = window.APP_CONFIG || APP_CFG;
window.APP_CFG = APP_CFG;
function appCfg() { return window.APP_CONFIG || window.APP_CFG || APP_CFG; }

function getSB() { return window.supabaseClient || null; }

/* ═══════════════════════════════════════════════════════════
   1. DARK MODE
   ═══════════════════════════════════════════════════════════ */
var THEME_KEY  = 'aiflix_theme';
var LANG_KEY   = 'aiflix_lang';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  document.querySelectorAll('[data-theme-toggle]').forEach(el => {
    el.checked = theme === 'dark';
  });
}

function toggleTheme() {
  const current = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

(function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);
})();

/* ═══════════════════════════════════════════════════════════
   2. LANGUAGE
   ═══════════════════════════════════════════════════════════ */
const TRANSLATIONS = {
  en: {
    explore: 'Explore Series',
    login: 'Login',
    logout: 'Logout',
    loading: 'Loading…',
    pay_to_unlock: 'Watch with 1 credit',
    topup_text: 'Top up 500 FCFA = 5 credits',
    payment_success: 'Unlocked! Enjoy your film.',
    payment_failed: 'Payment failed. Please try again.',
    added_favorites: 'Added to favorites',
    removed_favorites: 'Removed from favorites',
    resume: 'Resume watching',
    sign_in_required: 'Please sign in to continue.',
    free_preview: 'Free Preview',
    not_enough_credits: 'Not enough credits. Top up first.',
  },
  fr: {
    explore: 'Explorer les Séries',
    login: 'Connexion',
    logout: 'Déconnexion',
    loading: 'Chargement…',
    pay_to_unlock: 'Regarder avec 1 crédit',
    topup_text: 'Rechargez 500 FCFA = 5 crédits',
    payment_success: 'Débloqué ! Bon film.',
    payment_failed: 'Paiement échoué. Réessayez.',
    added_favorites: 'Ajouté aux favoris',
    removed_favorites: 'Retiré des favoris',
    resume: 'Reprendre',
    sign_in_required: 'Veuillez vous connecter.',
    free_preview: 'Aperçu Gratuit',
    not_enough_credits: 'Pas assez de crédits. Rechargez.',
  }
};

function getLang() { return localStorage.getItem(LANG_KEY) || 'en'; }
function t(key) {
  let val = TRANSLATIONS[getLang()][key] || TRANSLATIONS['en'][key] || key;
  var c = appCfg();
  if (key === 'pay_to_unlock') val = 'Watch with ' + c.FILM_PRICE_CREDITS + ' credit (' + c.CREDIT_VALUE_FCFA + ' ' + c.CURRENCY + ')';
  if (key === 'topup_text') val = 'Top up ' + c.TOPUP_AMOUNT_FCFA + ' ' + c.CURRENCY + ' = ' + c.CREDITS_PER_TOPUP + ' credits';
  return val;
}

function setLang(lang) {
  localStorage.setItem(LANG_KEY, lang);
  document.querySelectorAll('[data-lang-select]').forEach(el => el.value = lang);
}

(function initLang() { setLang(getLang()); })();

/* ═══════════════════════════════════════════════════════════
   3. NAVIGATION
   ═══════════════════════════════════════════════════════════ */
function initNavbar() {
  const navbar  = document.querySelector('.navbar');
  const hamburger = document.querySelector('.hamburger');
  const drawer  = document.querySelector('.nav-drawer');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });
  }
  if (hamburger && drawer) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('open');
      drawer.classList.toggle('open');
    });
    drawer.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        hamburger.classList.remove('open');
        drawer.classList.remove('open');
      });
    });
  }
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a, .nav-drawer a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === current || (current === '' && href === 'index.html')) {
      a.classList.add('active');
    }
  });
}
document.addEventListener('DOMContentLoaded', initNavbar);

/* ═══════════════════════════════════════════════════════════
   4. AUTH UI HELPERS (Supabase-backed)
   ═══════════════════════════════════════════════════════════ */
async function syncAuthUI() {
  const sb = getSB();
  if (!sb) return;
  let user = null;
  try { const { data } = await sb.auth.getUser(); user = data?.user || null; } catch (e) {}
  const loginBtn  = document.getElementById('btn-login');
  const navAvatar = document.getElementById('nav-avatar');
  const walletBadge = document.getElementById('wallet-badge');
  const walletCredits = document.getElementById('wallet-credits');
  if (user) {
    if (loginBtn) loginBtn.style.display = 'none';
    if (navAvatar) {
      navAvatar.style.display = 'block';
      let profile = null;
      try { profile = await getUserProfile(user.id); } catch (e) {}
      const name = profile?.full_name || user.user_metadata?.full_name || user.email;
      navAvatar.src = profile?.avatar_url ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1976D2&color=fff`;
      navAvatar.title = name;
    }
    if (walletBadge) {
      walletBadge.style.display = 'inline-flex';
      if (walletCredits && typeof getUserCredits === 'function') {
        try { walletCredits.textContent = await getUserCredits(user.id); } catch (e) {}
      }
    }
  } else {
    if (loginBtn) loginBtn.style.display = '';
    if (navAvatar) navAvatar.style.display = 'none';
    if (walletBadge) walletBadge.style.display = 'none';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  syncAuthUI();
  const sb = getSB();
  if (sb) sb.auth.onAuthStateChange(() => syncAuthUI());
});

/* ═══════════════════════════════════════════════════════════
   5. AUTH MODAL
   ═══════════════════════════════════════════════════════════ */
function openAuthModal(defaultTab = 'login') {
  const overlay = document.getElementById('auth-modal');
  if (!overlay) return;
  overlay.classList.add('open');
  document.body.classList.add('modal-open');
  switchAuthTab(defaultTab);
}

function closeAuthModal() {
  const overlay = document.getElementById('auth-modal');
  if (overlay) overlay.classList.remove('open');
  _releaseBodyScroll();
}

function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.querySelectorAll('.auth-form').forEach(f => f.style.display = f.dataset.form === tab ? '' : 'none');
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email')?.value.trim();
  const password = document.getElementById('login-password')?.value;
  const btn = e.currentTarget?.querySelector('button[type="submit"]');
  const sb = getSB();
  if (!sb?.auth) {
    showToast('Connection error: Supabase did not load. Please check supabase.js.', 'error', 6000);
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }
  try {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { showToast(error.message, 'error', 6000); return; }
    showToast('Login successful!', 'success');
    closeAuthModal();
    await syncAuthUI();
  } catch (error) {
    showToast(error.message || 'Unable to log in. Please try again.', 'error', 6000);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('reg-name')?.value.trim();
  const email = document.getElementById('reg-email')?.value.trim();
  const password = document.getElementById('reg-password')?.value;
  const btn = e.currentTarget?.querySelector('button[type="submit"]');
  const sb = getSB();
  if (!sb?.auth) { showToast('Connection error: Supabase did not load.', 'error', 6000); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Creating account...'; }
  try {
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) { showToast(error.message, 'error', 6000); return; }
    if (data?.session) showToast('Account created successfully!', 'success');
    else showToast('Account created! Please check your email to confirm it.', 'success', 6000);
    closeAuthModal();
  } catch (error) {
    showToast(error.message || 'Unable to create your account.', 'error', 6000);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Create Account'; }
  }
}

async function handleGoogleLogin() {
  const sb = getSB();
  if (!sb?.auth) { showToast('Google sign-in unavailable: Supabase did not load.', 'error', 6000); return; }
  try {
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + '/services.html' }
    });
    if (error) showToast(error.message, 'error');
  } catch (error) {
    showToast(error.message || 'Google sign-in failed.', 'error', 6000);
  }
}

async function handleLogout() {
  const sb = getSB();
  if (sb) await sb.auth.signOut();
  showToast('Signed out successfully.', 'success');
  syncAuthUI();
  window.location.href = 'index.html';
}

/* ═══════════════════════════════════════════════════════════
   6. TOAST NOTIFICATIONS
   ═══════════════════════════════════════════════════════════ */
function showToast(message, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(40px)';
    toast.style.transition = 'all .3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/* ═══════════════════════════════════════════════════════════
   7. PAGE LOADER — NEVER STUCK AGAIN
   ═══════════════════════════════════════════════════════════ */
function hideLoader() {
  const loader = document.getElementById('page-loader');
  if (loader) {
    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 400);
  }
}
window.addEventListener('load', () => setTimeout(hideLoader, 300));
// SAFETY: force-hide after 2.5s even if load event / Supabase fails
setTimeout(hideLoader, 2500);
// Extra safety: hide on DOM ready too
document.addEventListener('DOMContentLoaded', () => setTimeout(hideLoader, 800));

/* ═══════════════════════════════════════════════════════════
   8. FAVORITES — SINGLE SOURCE, TIKTOK RED HEART
   ═══════════════════════════════════════════════════════════ */
function setFavUI(btn, liked) {
  if (!btn) return;
  btn.classList.toggle('liked', liked);
  btn.classList.toggle('active', liked);
  btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
  const icon = btn.querySelector('.material-symbols-outlined');
  if (icon) {
    icon.style.color = liked ? '#e53935' : '';
    icon.style.fontVariationSettings = liked ? "'FILL' 1,'wght' 400,'GRAD' 0,'opsz' 24" : "'FILL' 0,'wght' 400,'GRAD' 0,'opsz' 24";
  }
  const filmId = btn.dataset.filmId;
  if (filmId) {
    document.querySelectorAll('.fav-btn[data-film-id="' + filmId + '"]').forEach(b => {
      if (b !== btn) setFavUI(b, liked);
    });
  }
}

async function toggleFavorite(filmId, btn) {
  const sb = getSB();
  if (!sb) { showToast('Supabase not ready.', 'error'); return; }
  const user = await getCurrentUser().catch(() => null);
  if (!user) { showToast(t('sign_in_required'), 'error'); openAuthModal('login'); return; }
  if (btn && btn.disabled) return;
  if (btn) btn.disabled = true;
  const wasLiked = btn ? btn.classList.contains('liked') : false;
  const nowLiked = !wasLiked;
  if (btn) setFavUI(btn, nowLiked);
  try {
    if (wasLiked) {
      const { error } = await sb.from('favorites').delete().eq('user_id', user.id).eq('film_id', filmId);
      if (error) throw error;
      showToast(t('removed_favorites'), 'info');
    } else {
      const { error } = await sb.from('favorites').upsert({ user_id: user.id, film_id: filmId }, { onConflict: 'user_id,film_id' });
      if (error) throw error;
      showToast(t('added_favorites'), 'success');
    }
  } catch (e) {
    if (btn) setFavUI(btn, wasLiked);
    showToast(e.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function checkFavoriteStatus(filmId, btn) {
  const sb = getSB();
  if (!sb) return;
  const user = await getCurrentUser().catch(() => null);
  if (!user || !btn) return;
  const { data } = await sb.from('favorites').select('id').eq('user_id', user.id).eq('film_id', filmId).maybeSingle();
  if (data) setFavUI(btn, true);
}

/* ═══════════════════════════════════════════════════════════
   9. PAYWALL / WALLET — NO FAKE PAYMENTS
   ═══════════════════════════════════════════════════════════ */
async function openPaywall(filmId, filmTitle) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) { openAuthModal('login'); return; }
  window.location.href = 'services.html';
}

function closePaywall() {
  const overlay = document.getElementById('paywall-modal');
  if (overlay) { overlay.classList.remove('open'); overlay.dataset.seasonId = ''; }
  _releaseBodyScroll();
}

async function processPayment(e) {
  if (e) e.preventDefault();
  showToast('Please use Top Up in Services to add credits.', 'info');
  window.location.href = 'services.html';
}

async function unlockFilmWithCredit(filmId, filmTitle) {
  const sb = getSB();
  if (!sb) return { ok: false, error: 'No connection' };
  const user = await getCurrentUser().catch(() => null);
  if (!user) { openAuthModal('login'); return { ok: false, needLogin: true }; }
  if (typeof spendCreditForFilm !== 'function') {
    showToast('Wallet not ready. Go to Services.', 'error');
    return { ok: false };
  }
  const res = await spendCreditForFilm(user.id, filmId, filmTitle);
  if (!res.ok && res.needTopup) showToast(t('not_enough_credits'), 'error');
  else if (res.ok) showToast(t('payment_success'), 'success');
  else if (res.error) showToast(res.error, 'error');
  return res;
}

/* ═══════════════════════════════════════════════════════════
   10. FORMAT HELPERS — All from APP_CONFIG
   ═══════════════════════════════════════════════════════════ */
function formatDuration(seconds) {
  if (!seconds) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(getLang() === 'fr' ? 'fr-FR' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
}

function formatPrice(amount, currency) {
  var c = appCfg();
  const cur = currency || c.CURRENCY || 'FCFA';
  return `${Number(amount || 0).toLocaleString()} ${cur}`;
}

function formatCreditPrice(credits) {
  var c = appCfg();
  const n = credits ?? c.FILM_PRICE_CREDITS;
  return `${n} credit${n > 1 ? 's' : ''} (${c.CREDIT_VALUE_FCFA * n} ${c.CURRENCY})`;
}

function filmPriceText() {
  var c = appCfg();
  return `${c.FILM_PRICE_CREDITS} credit (${c.CREDIT_VALUE_FCFA} ${c.CURRENCY})`;
}

function topupPriceText() {
  var c = appCfg();
  return `${c.TOPUP_AMOUNT_FCFA} ${c.CURRENCY} = ${c.CREDITS_PER_TOPUP} credits`;
}

function placeholderThumb(text = '🎬') {
  return `https://placehold.co/320x180/1976D2/ffffff?text=${encodeURIComponent(text)}`;
}

function isFreePart(partNumber) {
  var c = appCfg();
  return Number(partNumber) === Number(c.FREE_PART_NUMBER || 1);
}

/* ═══════════════════════════════════════════════════════════
   11. CLOSE MODALS ON OVERLAY CLICK
   ═══════════════════════════════════════════════════════════ */
function _releaseBodyScroll() {
  const anyOpen = document.querySelector('.modal-overlay.open, .player-modal.open');
  if (!anyOpen) document.body.classList.remove('modal-open');
}

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
    _releaseBodyScroll();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const openModals = document.querySelectorAll('.modal-overlay.open, .player-modal.open');
    if (openModals.length) {
      openModals[openModals.length - 1].classList.remove('open');
      _releaseBodyScroll();
    }
  }
});

/* ═══════════════════════════════════════════════════════════
   12. SERVICE WORKER REGISTRATION
   ═══════════════════════════════════════════════════════════ */
(function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => {
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              showToast('🔄 New version available. Refresh to update.', 'info', 6000);
            }
          });
        });
      })
      .catch(err => console.warn('[SW] Registration failed:', err));
  });
  const offlineBanner = document.getElementById('offline-banner');
  window.addEventListener('offline', () => {
    if (offlineBanner) offlineBanner.style.display = 'block';
    else showToast("📶 You're offline. Some features are unavailable.", 'warning', 5000);
  });
  window.addEventListener('online', () => {
    if (offlineBanner) offlineBanner.style.display = 'none';
    showToast('✅ Back online!', 'success', 2500);
  });
})();
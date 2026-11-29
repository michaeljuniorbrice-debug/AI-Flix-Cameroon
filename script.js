/**
 * script.js — AI Flix Cameroon
 * Shared utilities: navigation, dark mode, auth, toasts,
 * watch progress helpers, favorites, language.
 */

/* ═══════════════════════════════════════════════════════════
   1. DARK MODE
   ═══════════════════════════════════════════════════════════ */
const THEME_KEY  = 'aiflix_theme';
const LANG_KEY   = 'aiflix_lang';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  // Sync all theme toggles on the page
  document.querySelectorAll('[data-theme-toggle]').forEach(el => {
    el.checked = theme === 'dark';
  });
}

function toggleTheme() {
  const current = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// Apply on load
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
    pay_to_unlock: 'Pay 500 FCFA to unlock',
    payment_success: 'Payment successful! Season unlocked.',
    payment_failed: 'Payment failed. Please try again.',
    added_favorites: 'Added to favorites',
    removed_favorites: 'Removed from favorites',
    resume: 'Resume watching',
    sign_in_required: 'Please sign in to continue.',
    free_preview: 'Free Preview',
  },
  fr: {
    explore: 'Explorer les Séries',
    login: 'Connexion',
    logout: 'Déconnexion',
    loading: 'Chargement…',
    pay_to_unlock: 'Payez 500 FCFA pour débloquer',
    payment_success: 'Paiement réussi ! Saison débloquée.',
    payment_failed: 'Paiement échoué. Réessayez.',
    added_favorites: 'Ajouté aux favoris',
    removed_favorites: 'Retiré des favoris',
    resume: 'Reprendre',
    sign_in_required: 'Veuillez vous connecter.',
    free_preview: 'Aperçu Gratuit',
  }
};

function getLang() { return localStorage.getItem(LANG_KEY) || 'en'; }
function t(key) { return TRANSLATIONS[getLang()][key] || TRANSLATIONS['en'][key] || key; }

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

  // Scroll shadow
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 10);
    }, { passive: true });
  }

  // Hamburger toggle
  if (hamburger && drawer) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('open');
      drawer.classList.toggle('open');
    });
    // Close drawer on link click
    drawer.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        hamburger.classList.remove('open');
        drawer.classList.remove('open');
      });
    });
  }

  // Highlight active nav link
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
  if (!supabase) return;
  const user = await getCurrentUser();
  const loginBtn  = document.getElementById('btn-login');
  const navAvatar = document.getElementById('nav-avatar');

  if (user) {
    if (loginBtn) loginBtn.style.display = 'none';
    if (navAvatar) {
      navAvatar.style.display = 'block';
      const profile = await getUserProfile(user.id);
      const name = profile?.full_name || user.user_metadata?.full_name || user.email;
      navAvatar.src = profile?.avatar_url ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1976D2&color=fff`;
      navAvatar.title = name;
    }
  } else {
    if (loginBtn) loginBtn.style.display = '';
    if (navAvatar) navAvatar.style.display = 'none';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  syncAuthUI();
  if (supabase) {
    supabase.auth.onAuthStateChange(() => syncAuthUI());
  }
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

  if (typeof supabase === 'undefined' || !supabase?.auth) {
    showToast('Connection error: Supabase did not load. Please check supabase.js.', 'error', 6000);
    console.error('Supabase client is unavailable.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Signing in...';
  }

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      console.error('Login error:', error);
      showToast(error.message, 'error', 6000);
      return;
    }

    showToast('Login successful!', 'success');
    closeAuthModal();
    await syncAuthUI();

  } catch (error) {
    console.error('Unexpected login error:', error);
    showToast(error.message || 'Unable to log in. Please try again.', 'error', 6000);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  }
}

async function handleRegister(e) {
  e.preventDefault();

  const name = document.getElementById('reg-name')?.value.trim();
  const email = document.getElementById('reg-email')?.value.trim();
  const password = document.getElementById('reg-password')?.value;
  const btn = e.currentTarget?.querySelector('button[type="submit"]');

  if (typeof supabase === 'undefined' || !supabase?.auth) {
    showToast('Connection error: Supabase did not load.', 'error', 6000);
    console.error('Supabase client is unavailable.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Creating account...';
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name }
      }
    });

    if (error) {
      console.error('Registration error:', error);
      showToast(error.message, 'error', 6000);
      return;
    }

    if (data?.session) {
      showToast('Account created successfully!', 'success');
    } else {
      showToast('Account created! Please check your email to confirm it.', 'success', 6000);
    }

    closeAuthModal();

  } catch (error) {
    console.error('Unexpected registration error:', error);
    showToast(error.message || 'Unable to create your account.', 'error', 6000);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  }
}

/*async function handleGoogleLogin() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + '/services.html' }
  });
  if (error) showToast(error.message, 'error');
}*/

async function handleGoogleLogin() {
  if (typeof supabase === 'undefined' || !supabase?.auth) {
    showToast('Google sign-in unavailable: Supabase did not load.', 'error', 6000);
    console.error('Supabase client is unavailable.');
    return;
  }

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/services.html'
      }
    });

    if (error) {
      console.error('Google sign-in error:', error);
      showToast(error.message, 'error', 6000);
    }
  } catch (error) {
    console.error('Unexpected Google sign-in error:', error);
    showToast(error.message || 'Google sign-in failed.', 'error', 6000);
  }
}


async function handleLogout() {
  await supabase.auth.signOut();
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
   7. PAGE LOADER
   ═══════════════════════════════════════════════════════════ */
function hideLoader() {
  const loader = document.getElementById('page-loader');
  if (loader) {
    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 400);
  }
}
window.addEventListener('load', () => setTimeout(hideLoader, 300));


/* ═══════════════════════════════════════════════════════════
   8. FAVORITES (local + Supabase)
   ═══════════════════════════════════════════════════════════ */
async function toggleFavorite(filmId, btn) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) { openAuthModal(); return; }

  const { data: existing } = await supabase
    .from('favorites')
    .select('id')
    .eq('user_id', user.id)
    .eq('film_id', filmId)
    .single();

  if (existing) {
    await supabase.from('favorites').delete().eq('id', existing.id);
    btn.classList.remove('active');
    showToast(t('removed_favorites'));
  } else {
    await supabase.from('favorites').insert({ user_id: user.id, film_id: filmId });
    btn.classList.add('active');
    showToast(t('added_favorites'), 'success');
  }
}

async function checkFavoriteStatus(filmId, btn) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return;
  const { data } = await supabase
    .from('favorites')
    .select('id')
    .eq('user_id', user.id)
    .eq('film_id', filmId)
    .single();
  if (data) btn.classList.add('active');
}


/* ═══════════════════════════════════════════════════════════
   9. PAYWALL MODAL
   ═══════════════════════════════════════════════════════════ */
async function openPaywall(seasonId, seasonTitle, filmTitle) {
  const user = await getCurrentUser().catch(() => null);
  if (!user) { openAuthModal(); return; }

  const overlay = document.getElementById('paywall-modal');
  if (!overlay) return;

  document.getElementById('paywall-season-name').textContent = `${seasonTitle} — ${filmTitle}`;
  overlay.dataset.seasonId = seasonId;
  overlay.classList.add('open');
  document.body.classList.add('modal-open');
}

function closePaywall() {
  const overlay = document.getElementById('paywall-modal');
  if (overlay) { overlay.classList.remove('open'); overlay.dataset.seasonId = ''; }
  _releaseBodyScroll();
}

async function processPayment(e) {
  e.preventDefault();
  if (!supabase) { showToast('No connection to server. Please check your internet.', 'error'); return; }
  const overlay  = document.getElementById('paywall-modal');
  const seasonId = overlay.dataset.seasonId;
  const momoNum  = document.getElementById('momo-number').value.trim();
  const user     = await getCurrentUser();
  const btn      = e.target.querySelector('button[type=submit]');

  if (!momoNum || momoNum.length < 9) {
    showToast('Please enter a valid MoMo number (9+ digits).', 'error');
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '⏳ Processing…';

  // Simulate MTN MoMo API call (replace with real API in production)
  await simulateMoMoPayment(momoNum);

  // Insert successful purchase
  const txId = 'MOMO-' + Date.now();
  const { error } = await supabase.from('purchases').upsert({
    user_id: user.id,
    season_id: seasonId,
    amount: 500,
    payment_status: 'success',
    mtn_momo_transaction_id: txId,
    momo_number: momoNum
  }, { onConflict: 'user_id,season_id' });

  btn.disabled = false;
  btn.innerHTML = '💳 Pay 500 FCFA';

  if (error) {
    showToast(t('payment_failed'), 'error');
    return;
  }

  // Show success UI
  const formWrap = document.getElementById('payment-form-wrap');
  const successWrap = document.getElementById('payment-success-wrap');
  if (formWrap) formWrap.style.display = 'none';
  if (successWrap) successWrap.style.display = '';

  showToast(t('payment_success'), 'success');

  // Reload page content after 2.5s
  setTimeout(() => {
    closePaywall();
    if (formWrap) formWrap.style.display = '';
    if (successWrap) successWrap.style.display = 'none';
    // Trigger UI refresh — implementations listen for this
    document.dispatchEvent(new CustomEvent('purchase-success', { detail: { seasonId } }));
  }, 2500);
}

/** Simulates a 1.5-second MoMo API processing delay */
function simulateMoMoPayment(number) {
  return new Promise(resolve => setTimeout(resolve, 1500));
}


/* ═══════════════════════════════════════════════════════════
   10. FORMAT HELPERS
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

function formatPrice(amount, currency = 'FCFA') {
  return `${amount.toLocaleString()} ${currency}`;
}

/** Builds a placeholder thumbnail SVG data-url (used when no URL supplied) */
function placeholderThumb(text = '🎬') {
  return `https://placehold.co/320x180/1976D2/ffffff?text=${encodeURIComponent(text)}`;
}


/* ═══════════════════════════════════════════════════════════
   11. CLOSE MODALS ON OVERLAY CLICK
   ═══════════════════════════════════════════════════════════ */

/**
 * Release body scroll-lock only when NO modals remain open.
 */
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

// Escape key closes the topmost open modal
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
   12. SERVICE WORKER REGISTRATION (offline support)
   ═══════════════════════════════════════════════════════════ */
(function registerSW() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => {
        console.log('[SW] Registered, scope:', reg.scope);

        // Notify user when a new version is available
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

  // Show offline banner on any page when connection drops
  const offlineBanner = document.getElementById('offline-banner');
  window.addEventListener('offline', () => {
    if (offlineBanner) {
      offlineBanner.style.display = 'block';
    } else {
      showToast('📶 You\'re offline. Some features are unavailable.', 'warning', 5000);
    }
  });
  window.addEventListener('online', () => {
    if (offlineBanner) offlineBanner.style.display = 'none';
    showToast('✅ Back online!', 'success', 2500);
  });
})();

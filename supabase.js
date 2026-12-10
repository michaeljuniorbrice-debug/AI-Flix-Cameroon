/**
 * supabase.js — Supabase Client Configuration
 * AI Flix Cameroon - WALLET + CONFIG EDITION - FIXED CFG COLLISION
 *
 * RULE: Never hardcode price / credits / Fapshi link here.
 * All business values live in config.js -> window.APP_CONFIG
 */

// ── Config — DO NOT use `const CFG` here — script.js also used CFG and crashed.
// Use SUPA_CFG, unique to this file.
var SUPA_CFG = window.APP_CONFIG || {
  CURRENCY: 'FCFA',
  ADMIN_EMAIL: 'michaeljuniorbrice@gmail.com',
  ADMIN_WHATSAPP: '237683329891',
  CREDIT_VALUE_FCFA: 100,
  CREDITS_PER_TOPUP: 5,
  TOPUP_AMOUNT_FCFA: 500,
  FILM_PRICE_CREDITS: 1,
  FAPSHI_LINK: 'https://pay.fapshi.com/12619318',
  FAPSHI_MIN_COLLECT: 100,
  FAPSHI_MIN_WITHDRAW: 500,
  LEGACY_FILM_PRICE_FCFA: 500,
  FREE_PART_NUMBER: 1,
};
window.APP_CONFIG = window.APP_CONFIG || SUPA_CFG;
window.SUPA_CFG = SUPA_CFG;

function supaCfg() { return window.APP_CONFIG || window.SUPA_CFG || SUPA_CFG; }

// ── Supabase Credentials ──
var SUPABASE_URL = 'https://ebuezgwkybdxzsikdtge.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_tUbuDNTwMrVa8fviQN43zQ_PkgDANPX';

// ── Guard: DO NOT throw — throwing kills loader + whole page ──
if (!window.supabase || typeof window.supabase.createClient !== 'function') {
  console.error('Supabase CDN not loaded. Check <script> tag: https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/dist/umd/supabase.min.js');
  window.supabaseClient = null;
  // Let page still load, show login error instead of infinite spinner
} else {
  // ── Single Client Instance — use var, not const supabase (avoids shadowing library) ──
  var supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    }
  );
  window.supabaseClient = supabaseClient;
  window.supabaseInstance = supabaseClient;
}

function getSB() { return window.supabaseClient || null; }

/**
 * Helper: Get the currently authenticated user (or null)
 */
async function getCurrentUser() {
  try {
    var sb = getSB(); if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    return user;
  } catch (err) {
    console.error('getCurrentUser error:', err.message);
    return null;
  }
}

/**
 * Helper: Get extended profile from public.users table
 */
async function getUserProfile(userId) {
  if (!userId) return null;
  var sb = getSB(); if (!sb) return null;
  const { data, error } = await sb.from('users').select('*').eq('id', userId).single();
  if (error) { console.error('Profile fetch error:', error.message); return null; }
  return data;
}

/**
 * Helper: Upload a file to a Supabase Storage bucket.
 */
async function uploadFile(bucket, path, file) {
  var sb = getSB(); if (!sb) return null;
  const { data, error } = await sb.storage.from(bucket).upload(path, file, { upsert: true });
  if (error) { console.error('Upload error:', error.message); return null; }
  const { data: { publicUrl } } = sb.storage.from(bucket).getPublicUrl(data.path);
  return publicUrl;
}

/**
 * Helper: Check if a user has purchased a specific season (LEGACY)
 */
async function hasPurchasedSeason(userId, seasonId) {
  if (!userId || !seasonId) return false;
  var sb = getSB(); if (!sb) return false;
  const { data } = await sb.from('purchases').select('id').eq('user_id', userId).eq('season_id', seasonId).eq('payment_status', 'success').maybeSingle();
  return !!data;
}

/**
 * Helper: Check if a user has purchased a specific film (LEGACY + CREDIT)
 */
async function hasPurchasedFilm(userId, filmId) {
  if (!userId || !filmId) return false;
  var sb = getSB(); if (!sb) return false;
  const { data } = await sb.from('purchases').select('id').eq('user_id', userId).eq('film_id', filmId).eq('payment_status', 'success').maybeSingle();
  if (data) return true;
  const { data: seasons } = await sb.from('seasons').select('id').eq('film_id', filmId);
  if (seasons && seasons.length) {
    const ids = seasons.map(s => s.id);
    const { data: sp } = await sb.from('purchases').select('id').eq('user_id', userId).in('season_id', ids).eq('payment_status', 'success').maybeSingle();
    if (sp) return true;
  }
  return false;
}

/**
 * Helper: Record or update watch progress
 */
async function saveWatchProgress(userId, partId, progressSeconds, completed = false) {
  if (!userId || !partId) return;
  var sb = getSB(); if (!sb) return;
  const { error } = await sb.from('watch_history').upsert({
    user_id: userId, part_id: partId, progress_seconds: progressSeconds, completed, watched_at: new Date().toISOString()
  }, { onConflict: 'user_id,part_id' });
  if (error) console.error('saveWatchProgress error:', error.message);
}

/**
 * Helper: Get watch progress for a specific part
 */
async function getWatchProgress(userId, partId) {
  if (!userId || !partId) return 0;
  var sb = getSB(); if (!sb) return 0;
  const { data } = await sb.from('watch_history').select('progress_seconds').eq('user_id', userId).eq('part_id', partId).maybeSingle();
  return data?.progress_seconds || 0;
}

// ── WALLET ──
async function getUserCredits(userId) {
  if (!userId) return 0;
  try {
    var sb = getSB(); if (!sb) return 0;
    const { data, error } = await sb.from('users').select('credits').eq('id', userId).maybeSingle();
    if (error) { console.warn('getUserCredits:', error.message); return 0; }
    return data?.credits || 0;
  } catch (e) { console.warn('getUserCredits:', e.message); return 0; }
}

async function getWalletHistory(userId, limit = 50) {
  if (!userId) return [];
  var sb = getSB(); if (!sb) return [];
  const { data, error } = await sb.from('wallet_transactions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(limit);
  if (error) { console.warn('getWalletHistory:', error.message); return []; }
  return data || [];
}

async function spendCreditForFilm(userId, filmId, filmTitle) {
  if (!userId || !filmId) return { ok: false, error: 'Missing user or film' };
  var cfg = supaCfg();
  const priceCredits = cfg.FILM_PRICE_CREDITS ?? 1;
  const creditValue = cfg.CREDIT_VALUE_FCFA ?? 100;
  var sb = getSB(); if (!sb) return { ok: false, error: 'No connection' };
  if (await hasPurchasedFilm(userId, filmId)) return { ok: true, alreadyOwned: true };
  const credits = await getUserCredits(userId);
  if (credits < priceCredits) return { ok: false, needTopup: true, credits, required: priceCredits };
  const { error: updErr } = await sb.from('users').update({ credits: credits - priceCredits }).eq('id', userId);
  if (updErr) return { ok: false, error: updErr.message };
  try {
    await sb.from('wallet_transactions').insert({
      user_id: userId, type: 'SPEND', credits: -priceCredits, amount_fcfa: creditValue,
      film_id: filmId, film_title: filmTitle || null,
      description: 'Unlock film with ' + priceCredits + ' credit'
    });
  } catch (e) { console.warn('wallet_transactions SPEND log:', e.message); }
  const { error: purErr } = await sb.from('purchases').insert({
    user_id: userId, film_id: filmId, amount: creditValue, payment_status: 'success', payment_method: 'CREDIT'
  });
  if (purErr) {
    await sb.from('users').update({ credits }).eq('id', userId);
    return { ok: false, error: purErr.message };
  }
  return { ok: true, credits: credits - priceCredits };
}

async function topupCreditsForUser(userId, transId) {
  if (!userId) return null;
  var cfg = supaCfg();
  const perTopup = cfg.CREDITS_PER_TOPUP ?? 5;
  const topupAmount = cfg.TOPUP_AMOUNT_FCFA ?? 500;
  var sb = getSB(); if (!sb) throw new Error('No connection');
  const credits = await getUserCredits(userId);
  const newBal = credits + perTopup;
  const { error: updErr } = await sb.from('users').update({ credits: newBal }).eq('id', userId);
  if (updErr) throw new Error(updErr.message);
  try {
    await sb.from('wallet_transactions').insert({
      user_id: userId, type: 'TOPUP', credits: perTopup, amount_fcfa: topupAmount,
      trans_id: transId || null,
      description: 'Top-up ' + topupAmount + ' ' + (cfg.CURRENCY || 'FCFA') + ' = ' + perTopup + ' credits'
    });
  } catch (e) { console.warn('wallet_transactions TOPUP log:', e.message); }
  return newBal;
}

async function adminAdjustCredits(userId, deltaCredits, reason) {
  if (!userId || !deltaCredits) return null;
  var sb = getSB(); if (!sb) throw new Error('No connection');
  const credits = await getUserCredits(userId);
  const newBal = Math.max(0, credits + deltaCredits);
  const { error } = await sb.from('users').update({ credits: newBal }).eq('id', userId);
  if (error) throw new Error(error.message);
  try {
    await sb.from('wallet_transactions').insert({
      user_id: userId, type: 'ADMIN_ADJUST', credits: deltaCredits, amount_fcfa: 0, description: reason || 'Admin adjustment'
    });
  } catch (e) {}
  return newBal;
}

function isAdminUser(user) {
  if (!user) return false;
  const adminEmail = (supaCfg().ADMIN_EMAIL || '').toLowerCase();
  return (user.email || '').toLowerCase() === adminEmail;
}

window.getUserCredits = getUserCredits;
window.getWalletHistory = getWalletHistory;
window.spendCreditForFilm = spendCreditForFilm;
window.topupCreditsForUser = topupCreditsForUser;
window.adminAdjustCredits = adminAdjustCredits;
window.hasPurchasedFilm = hasPurchasedFilm;
window.isAdminUser = isAdminUser;
window.getSB = getSB;
/**
 * supabase.js — Supabase Client Configuration
 * AI Flix Cameroon - FIXED
 */

// ── Config ──
const SUPABASE_URL = 'https://ebuezgwkybdxzsikdtge.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_tUbuDNTwMrVa8fviQN43zQ_PkgDANPX'; // New publishable key format - make sure your CDN is @2.39.0+

// ── Guard: Check library BEFORE using it ──
if (!window.supabase || typeof window.supabase.createClient !== 'function') {
  console.error('Supabase CDN not loaded. Check your <script> tag: https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/dist/umd/supabase.min.js');
  throw new Error('Supabase library is unavailable.');
}

// ── Single Client Instance ──
const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce' // Required for Google Login to work properly
    }
  }
);

// Make it available globally for all pages
window.supabaseClient = supabase;

/**
 * Helper: Get the currently authenticated user (or null)
 */
async function getCurrentUser() {
  try {
    const { data: { user } } = await supabase.auth.getUser();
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
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) {
    console.error('Profile fetch error:', error.message);
    return null;
  }
  return data;
}

/**
 * Helper: Upload a file to a Supabase Storage bucket.
 */
async function uploadFile(bucket, path, file) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: true });
  if (error) {
    console.error('Upload error:', error.message);
    return null;
  }
  const { data: { publicUrl } } = supabase.storage
    .from(bucket)
    .getPublicUrl(data.path);
  return publicUrl;
}

/**
 * Helper: Check if a user has purchased a specific season
 */
async function hasPurchasedSeason(userId, seasonId) {
  if (!userId || !seasonId) return false;
  const { data } = await supabase
    .from('purchases')
    .select('id')
    .eq('user_id', userId)
    .eq('season_id', seasonId)
    .eq('payment_status', 'success')
    .maybeSingle(); // FIX: use maybeSingle() not single() to prevent crash if no purchase
  return !!data;
}

/**
 * Helper: Record or update watch progress
 */
async function saveWatchProgress(userId, partId, progressSeconds, completed = false) {
  if (!userId || !partId) return;
  const { error } = await supabase
    .from('watch_history')
    .upsert({
      user_id: userId,
      part_id: partId,
      progress_seconds: progressSeconds,
      completed,
      watched_at: new Date().toISOString()
    }, { onConflict: 'user_id,part_id' });
  if (error) console.error('saveWatchProgress error:', error.message);
}

/**
 * Helper: Get watch progress for a specific part
 */
async function getWatchProgress(userId, partId) {
  if (!userId || !partId) return 0;
  const { data } = await supabase
    .from('watch_history')
    .select('progress_seconds')
    .eq('user_id', userId)
    .eq('part_id', partId)
    .maybeSingle();
  return data?.progress_seconds || 0;
}
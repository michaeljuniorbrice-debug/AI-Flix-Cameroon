cat > config.js << 'EOF'
/* config.js - SINGLE SOURCE OF TRUTH - Change ONLY here */
const APP_CONFIG = {
  APP_NAME: 'AI Flix CM',
  CURRENCY: 'FCFA',
  ADMIN_EMAIL: 'michaeljuniorbrice@gmail.com',
  ADMIN_WHATSAPP: '237683329891',

  // WALLET - This solves Fapshi minimum
  CREDIT_VALUE_FCFA: 100,      // 1 credit = 100 FCFA = 1 film
  CREDITS_PER_TOPUP: 5,        // Top-up gives 5 credits
  TOPUP_AMOUNT_FCFA: 500,       // What Fapshi sees - ALWAYS 500, never fails
  FILM_PRICE_CREDITS: 1,        // 1 film = 1 credit
  FAPSHI_LINK: 'https://pay.fapshi.com/12619318',
  FAPSHI_MIN_COLLECT: 100,
  FAPSHI_MIN_WITHDRAW: 500,

  // LEGACY - kept so old purchases still work
  LEGACY_FILM_PRICE_FCFA: 500,

  // RULES - Do not change in code
  FREE_PART_NUMBER: 1, // Part 1 is ALWAYS free for everyone
};
window.APP_CONFIG = APP_CONFIG;
// Helpers so you never hardcode again
window.fmtPrice = (n) => n + ' ' + APP_CONFIG.CURRENCY;
window.filmPriceText = () => APP_CONFIG.FILM_PRICE_CREDITS + ' credit (' + APP_CONFIG.CREDIT_VALUE_FCFA + ' ' + APP_CONFIG.CURRENCY + ')';
EOF
cat config.js
export const API_BASE_URL = 'https://onrender.com';

export const COLORS = {
  bg: '#05070D',
  card: '#0F1626',
  border: '#1E293B',
  gold: '#FFD700',
  text: '#FFFFFF',
  muted: '#94A3B8',
};

export const DEFAULT_BRANDS = [
  'Amazon Pay',
  'Flipkart',
  'Blinkit',
  'Zepto',
  'Zomato',
  'District',
];

export const DEFAULT_VOUCHERS = [
  { id: 'v1', tier: 'STARTER', amount: 100 },
  { id: 'v2', tier: 'BEGINNER', amount: 250 },
  { id: 'v3', tier: 'INTERMEDIATE', amount: 500 },
  { id: 'v4', tier: 'ADVANCED', amount: 1500 },
  { id: 'v5', tier: 'EXPERT', amount: 5000 },
  { id: 'v6', tier: 'LEGEND', amount: 10000 },
];

export const DEFAULT_CONFIG = {
  live_ecpm: 100,
  coins_per_line: 10,
  referral_bonus: 25,
  brands: DEFAULT_BRANDS,
  vouchers: DEFAULT_VOUCHERS,
  ad_timings: {
    pre_game_sec: 15,
    post_round_sec: 30,
    retry_sec: 15,
    banner_refresh_sec: 30,
  },
  ad_keys: {
    admob_banner_id: 'ca-app-pub-3940256099942544/6300978111',
    admob_interstitial_id: 'ca-app-pub-3940256099942544/1033173712',
    admob_rewarded_id: 'ca-app-pub-3940256099942544/5224354917',
  },
  winner_popup_enabled: false,
  winner_popup_title: 'Recent Voucher Winner!',
  winner_proof_url: '',
  winner_popup_caption: 'Verified E-Gift Voucher delivered!',
};

// 60/35/5 Split (40% User Pool) & Live eCPM ఆధారంగా అవసరమైన M Coins లెక్కింపు
export function calculateRequiredCoins(voucherRupees, liveEcpm = 100) {
  const safeEcpm = Math.max(10, Number(liveEcpm) || 100);
  const userPoolPer1000Ads = safeEcpm * 0.4;
  const impressionsNeeded = (Number(voucherRupees) / userPoolPer1000Ads) * 1000;
  return Math.max(100, Math.ceil(impressionsNeeded * 10));
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { API_BASE_URL, HMAC_SECRET } from '../config/constants';

const USER_KEY = '@cubegrid_user_v1';
const ADMIN_TOKEN_KEY = '@cubegrid_admin_token_v1';

export const storage = {
  async getUser() {
    try {
      const raw = await AsyncStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  async saveUser(user) {
    try {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {}
  },
  async clearUser() {
    try {
      await AsyncStorage.removeItem(USER_KEY);
    } catch {}
  },
  async getAdminToken() {
    try {
      return await AsyncStorage.getItem(ADMIN_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  async saveAdminToken(token) {
    try {
      await AsyncStorage.setItem(ADMIN_TOKEN_KEY, token);
    } catch {}
  },
  async clearAdminToken() {
    try {
      await AsyncStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {}
  },
};

async function sha256Hex(text) {
  try {
    return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
  } catch {
    return 'fallback_sig_' + text.length;
  }
}

async function request(path, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const url = `${API_BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      throw new Error(data.detail || data.message || `HTTP ${res.status}`);
    }
    return data;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export const api = {
  async getConfig() {
    const data = await request('/api/config');
    if (data && data.config) {
      const c = data.config;
      return {
        ...c,
        live_ecpm_inr: data.live_ecpm_inr ?? c.fallback_ecpm_inr ?? 100,
        brands: Array.isArray(data.brands) ? data.brands : [],
        tiers: Array.isArray(data.tiers) ? data.tiers : [],
        ad_networks: Array.isArray(data.ad_networks) ? data.ad_networks : [],
        ad_timings: {
          pre_game_sec: c.ad_entry_sec ?? 15,
          post_round_sec: c.ad_reveal_sec ?? 30,
          retry_sec: c.ad_retry_sec ?? 30,
          banner_refresh_sec: c.ad_banner_refresh_sec ?? 30,
        },
      };
    }
    return data;
  },

  async login(payload) {
    const identifier = payload.identifier || payload.email || payload.phone || 'player';
    const cleanUid = identifier.replace(/[^a-zA-Z0-9_@.-]/g, '_');
    const isEmail = identifier.includes('@');
    try {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          uid: cleanUid,
          nickname: payload.nickname || 'Player',
          email: isEmail ? identifier : null,
          phone: !isEmail ? identifier : null,
          referred_by: payload.referral_code || null,
        }),
      });
      if (res && res.user) {
        res.user.id = res.user.uid;
        res.user.is_blocked = res.user.status === 'blocked';
      }
      return res;
    } catch {
      const fallbackUser = {
        id: cleanUid,
        uid: cleanUid,
        nickname: payload.nickname || 'Player',
        m_coins: 0,
        referral_code: 'YG' + Math.floor(100000 + Math.random() * 900000),
        is_blocked: false,
      };
      return { user: fallbackUser };
    }
  },

  async getProfile(userId) {
    const res = await request(`/api/user/${encodeURIComponent(userId)}/stats`);
    if (res && res.user) {
      res.user.id = res.user.uid;
      res.user.is_blocked = res.user.status === 'blocked';
      res.user.gifts = res.gifts || [];
      return res.user;
    }
    return res;
  },

  async submitRound(payload) {
    const timestamp = Math.floor(Date.now() / 1000);
    const uid = payload.uid || payload.user_id;
    const gameMode = payload.game_mode || payload.mode || 'BLOCKK BLAST';
    const linesCleared = payload.lines_cleared || 0;
    const levelReached = payload.level_reached || 1;
    const rawSig = `${uid}:${gameMode}:${linesCleared}:${levelReached}:${timestamp}`;
    const signature = await sha256Hex(rawSig + ':' + HMAC_SECRET);

    return request('/api/game/submit-round', {
      method: 'POST',
      body: JSON.stringify({
        uid,
        game_mode: gameMode,
        lines_cleared: linesCleared,
        combo_count: payload.combo_count || 0,
        level_reached: levelReached,
        moves_used: Math.max(1, payload.moves_used || linesCleared || 1),
        duration_sec: Math.max(5, payload.duration_sec || 90),
        timestamp,
        signature,
      }),
    });
  },

  async redeemVoucher(payload) {
    return request('/api/gifts/redeem', {
      method: 'POST',
      body: JSON.stringify({
        uid: payload.user_id || payload.uid,
        brand_name: payload.brand || payload.brand_name,
        tier_id: payload.tier_id || 1,
      }),
    });
  },

  async trackAdImpression(payload) {
    try {
      return await request('/api/ads/track', {
        method: 'POST',
        body: JSON.stringify({
          uid: payload.user_id || payload.uid || null,
          network_name: payload.network || 'AdMob',
          ad_type: payload.placement || 'interstitial',
          revenue_inr: payload.estimated_revenue_inr || 0.05,
          is_blank: false,
        }),
      });
    } catch {
      return null;
    }
  },

  async logBlankAd(payload) {
    try {
      return await request('/api/ads/blank', {
        method: 'POST',
        body: JSON.stringify({
          uid: payload.user_id || payload.uid || null,
          network_name: payload.network || 'AdMob',
          ad_type: payload.placement || 'banner',
          revenue_inr: 0,
          is_blank: true,
        }),
      });
    } catch {
      return null;
    }
  },

  async getLeaderboard() {
    const res = await request('/api/leaderboard');
    return res?.top_10 || [];
  },

  async deleteAccount(userId) {
    return request(`/api/user/delete?uid=${encodeURIComponent(userId)}`, {
      method: 'POST',
    });
  },

  async adminRequest(path, options = {}) {
    const token = await storage.getAdminToken();
    return request(path, {
      ...options,
      headers: {
        'x-admin-token': token || '',
        ...(options.headers || {}),
      },
    });
  },
};


import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/constants';

const USER_KEY = '@cubegrid_user';
const ADMIN_TOKEN_KEY = '@cubegrid_admin_token';

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const token = await AsyncStorage.getItem(ADMIN_TOKEN_KEY);
    const res = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.detail || data?.message || 'Server error');
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  getConfig: () => request('/api/config'),

  login: async (payload) => {
    try {
      return await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      return {
        user: {
          id: `local_${Date.now()}`,
          identifier: payload.identifier,
          nickname: payload.nickname || 'Player',
          m_coins: 0,
          total_coins_won: 0,
          games_played: 0,
          referral_code: 'YASH25',
          is_blocked: false,
        },
      };
    }
  },

  getProfile: (userId) => request(`/api/user/${userId}`),

  submitGameScore: async (payload) => {
    try {
      return await request('/api/game/score', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      return null;
    }
  },

  logBlankAd: async (payload) => {
    try {
      return await request('/api/ads/blank', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      return null;
    }
  },

  getLeaderboard: async () => {
    try {
      return await request('/api/leaderboard');
    } catch {
      return { leaderboard: [] };
    }
  },

  getMyGifts: async (userId) => {
    try {
      return await request(`/api/gifts/${userId}`);
    } catch {
      return { gifts: [] };
    }
  },

  redeemVoucher: (payload) =>
    request('/api/gifts/redeem', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAccount: async (userId) => {
    try {
      return await request(`/api/user/${userId}`, { method: 'DELETE' });
    } catch {
      return { ok: true };
    }
  },

  verifyAdminPin: (pin) =>
    request('/api/admin/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  getAdminDashboard: () => request('/api/admin/dashboard'),

  updateAdminConfig: (payload) =>
    request('/api/admin/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  blockUser: (userId, blocked) =>
    request(`/api/admin/users/${userId}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked }),
    }),
};

export const storage = {
  getUser: async () => {
    try {
      const raw = await AsyncStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  saveUser: async (user) => {
    try {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {}
  },
  clearUser: async () => {
    try {
      await AsyncStorage.removeItem(USER_KEY);
    } catch {}
  },
  getAdminToken: async () => {
    try {
      return await AsyncStorage.getItem(ADMIN_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  saveAdminToken: async (token) => {
    try {
      await AsyncStorage.setItem(ADMIN_TOKEN_KEY, token);
    } catch {}
  },
};

export default api;

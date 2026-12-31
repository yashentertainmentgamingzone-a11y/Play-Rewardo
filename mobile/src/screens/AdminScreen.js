import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, Switch, Alert, ActivityIndicator
} from 'react-native';
import { api, storage } from '../services/api';

export default function AdminScreen({ config, onConfigUpdated, onExit }) {
  const [tab, setTab] = useState('users'); // 'users' | 'coins' | 'ads' | 'settings' | 'security'
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [redeemQueue, setRedeemQueue] = useState([]);

  // Editable Reserve & Settings States (ADMIN25 & UPDATE10)
  const [reserveTopup, setReserveTopup] = useState('100000');
  const [liveEcpm, setLiveEcpm] = useState(String(config?.live_ecpm || 100));
  const [coinsPerLine, setCoinsPerLine] = useState(String(config?.coins_per_line || 10));
  const [preAdSec, setPreAdSec] = useState(String(config?.ad_timings?.pre_game_sec || 15));
  const [postAdSec, setPostAdSec] = useState(String(config?.ad_timings?.post_round_sec || 30));
  const [retryAdSec, setRetryAdSec] = useState(String(config?.ad_timings?.retry_sec || 15));
  const [bannerSec, setBannerSec] = useState(String(config?.ad_timings?.banner_refresh_sec || 30));

  // Winner Popup Settings (ADMIN25)
  const [winnerEnabled, setWinnerEnabled] = useState(Boolean(config?.winner_popup_enabled));
  const [winnerTitle, setWinnerTitle] = useState(config?.winner_popup_title || 'Recent Voucher Winner!');
  const [winnerUrl, setWinnerUrl] = useState(config?.winner_proof_url || '');
  const [winnerCaption, setWinnerCaption] = useState(config?.winner_popup_caption || 'Verified E-Gift Voucher delivered!');

  // Voucher Approval Code Input
  const [giftCodes, setGiftCodes] = useState({});

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const token = await storage.getAdminToken();
      const [ov, us, rq] = await Promise.all([
        api.getAdminOverview(token).catch(() => null),
        api.getAdminUsers(token).catch(() => ({ users: [] })),
        api.getAdminRedemptions(token).catch(() => ({ requests: [] })),
      ]);
      if (ov) setOverview(ov);
      setUsersList(us?.users || []);
      setRedeemQueue(rq?.requests || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleSaveConfig = async () => {
    try {
      const token = await storage.getAdminToken();
      const payload = {
        live_ecpm: Number(liveEcpm) || 100,
        coins_per_line: Number(coinsPerLine) || 10,
        ad_timings: {
          pre_game_sec: Number(preAdSec) || 15,
          post_round_sec: Number(postAdSec) || 30,
          retry_sec: Number(retryAdSec) || 15,
          banner_refresh_sec: Number(bannerSec) || 30,
        },
        winner_popup_enabled: winnerEnabled,
        winner_popup_title: winnerTitle,
        winner_proof_url: winnerUrl,
        winner_popup_caption: winnerCaption,
      };
      const res = await api.updateAdminConfig(token, payload);
      if (onConfigUpdated) onConfigUpdated(res?.config || payload);
      Alert.alert('Saved', 'Admin settings & ad timings updated live!');
      loadAdminData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save config.');
    }
  };

  const handleAdjustReserve = async () => {
    try {
      const token = await storage.getAdminToken();
      await api.adjustHouseReserve(token, Number(reserveTopup) || 0);
      Alert.alert('Reserve Updated', '100,000 House M Coins double-entry ledger updated.');
      loadAdminData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update reserve.');
    }
  };

  const handleToggleBlockUser = async (targetUser) => {
    try {
      const token = await storage.getAdminToken();
      await api.toggleBlockUser(token, targetUser.id, !targetUser.is_blocked);
      loadAdminData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Action failed.');
    }
  };

  const handleApproveGift = async (reqId) => {
    const code = giftCodes[reqId];
    if (!code?.trim()) {
      Alert.alert('Code Required', 'Enter the E-Gift Voucher code before approving.');
      return;
    }
    try {
      const token = await storage.getAdminToken();
      await api.approveRedemption(token, reqId, code.trim());
      Alert.alert('Approved', 'Voucher code saved & scheduled for +7d IST unlock.');
      loadAdminData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to approve request.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Owner Header */}
      <View style={styles.topHeader}>
        <Text style={styles.headerTitle}>OWNER ADMIN PANEL (ADMIN25)</Text>
        <TouchableOpacity style={styles.exitBtn} onPress={onExit}>
          <Text style={styles.exitTxt}>EXIT</Text>
        </TouchableOpacity>
      </View>

      {/* Persistent Top 2x2 KPI Strip (ADMIN25 + UPDATE10) */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{overview?.total_downloads ?? usersList.length}</Text>
          <Text style={styles.kpiLbl}>Total Downloads</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>
            {Number(overview?.house_reserve ?? 100000).toLocaleString()} M
          </Text>
          <Text style={styles.kpiLbl}>House M Coins Reserve</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>
            {Number(overview?.total_user_coins ?? 0).toLocaleString()} M
          </Text>
          <Text style={styles.kpiLbl}>Total User M Coins</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiVal}>₹{overview?.live_ecpm ?? liveEcpm}</Text>
          <Text style={styles.kpiLbl}>Live Mediation eCPM</Text>
        </View>
      </View>

      {/* Main Content Area */}
      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {loading && <ActivityIndicator color="#FFD700" style={{ marginVertical: 10 }} />}

        {/* TAB 1: USERS & AUDIT (ADMIN25 + UPDATE10) */}
        {tab === 'users' && (
          <View>
            <Text style={styles.sectionTitle}>User Tracking & Anti-Cheat Audit</Text>
            {usersList.map((u) => {
              const impossibleCoins = Number(u.m_coins || 0) > Number(overview?.house_reserve || 100000);
              return (
                <View key={u.id} style={styles.rowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>
                      {u.nickname} ({u.identifier}) {impossibleCoins ? '⚠️ IMPOSSIBLE COINS' : ''}
                    </Text>
                    <Text style={styles.rowSub}>
                      Games: {u.games_played || 0} • Balance: {Number(u.m_coins || 0).toLocaleString()} M Coins
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.blockBtn, u.is_blocked && styles.unblockBtn]}
                    onPress={() => handleToggleBlockUser(u)}
                  >
                    <Text style={styles.blockBtnTxt}>{u.is_blocked ? 'UNBLOCK' : 'BLOCK'}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* TAB 2: M COINS DOUBLE-ENTRY RESERVE LEDGER */}
        {tab === 'coins' && (
          <View>
            <Text style={styles.sectionTitle}>House M Coins Double-Entry Reserve</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={reserveTopup}
              onChangeText={setReserveTopup}
              placeholder="Adjust House Reserve (e.g. 100000)"
              placeholderTextColor="#64748B"
            />
            <TouchableOpacity style={styles.saveBtn} onPress={handleAdjustReserve}>
              <Text style={styles.saveBtnTxt}>UPDATE HOUSE RESERVE</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 3: ADS & TIMINGS (UPDATE8 & UPDATE10) */}
        {tab === 'ads' && (
          <View>
            <Text style={styles.sectionTitle}>Editable Ad Timings & Live eCPM</Text>
            <Text style={styles.fieldLbl}>Live Fallback eCPM (₹ per 1,000 impressions)</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={liveEcpm} onChangeText={setLiveEcpm} />

            <Text style={styles.fieldLbl}>Pre-Game Ad Duration (Seconds - Default 15s)</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={preAdSec} onChangeText={setPreAdSec} />

            <Text style={styles.fieldLbl}>Post-Round Reveal Ad Duration (Seconds - Default 30s)</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={postAdSec} onChangeText={setPostAdSec} />

            <Text style={styles.fieldLbl}>Retry Ad Duration (Seconds - Default 15s)</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={retryAdSec} onChangeText={setRetryAdSec} />

            <Text style={styles.fieldLbl}>Bottom Banner Auto-Refresh (Seconds - Default 30s)</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={bannerSec} onChangeText={setBannerSec} />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveConfig}>
              <Text style={styles.saveBtnTxt}>SAVE AD SETTINGS LIVE</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 4: GAME SETTINGS, REDEEM QUEUE & WINNER POPUP */}
        {tab === 'settings' && (
          <View>
            <Text style={styles.sectionTitle}>Gameplay & Winner Proof Popup</Text>
            <Text style={styles.fieldLbl}>M Coins Per Cleared Line</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={coinsPerLine} onChangeText={setCoinsPerLine} />

            <View style={styles.switchRow}>
              <Text style={styles.fieldLbl}>Winner Proof Popup ON/OFF</Text>
              <Switch value={winnerEnabled} onValueChange={setWinnerEnabled} thumbColor="#FFD700" />
            </View>
            <TextInput style={styles.input} value={winnerTitle} onChangeText={setWinnerTitle} placeholder="Popup Title" placeholderTextColor="#64748B" />
            <TextInput style={styles.input} value={winnerUrl} onChangeText={setWinnerUrl} placeholder="Winner Proof Image URL (3cm x 3cm)" placeholderTextColor="#64748B" />
            <TextInput style={styles.input} value={winnerCaption} onChangeText={setWinnerCaption} placeholder="Popup Caption" placeholderTextColor="#64748B" />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveConfig}>
              <Text style={styles.saveBtnTxt}>SAVE GAME & WINNER SETTINGS</Text>
            </TouchableOpacity>

            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>+7 Days IST Redeem Queue</Text>
            {redeemQueue.length === 0 ? (
              <Text style={styles.rowSub}>No pending voucher requests.</Text>
            ) : (
              redeemQueue.map((req) => (
                <View key={req.id} style={styles.rowCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{req.brand} • ₹{req.voucher_amount}</Text>
                    <Text style={styles.rowSub}>Status: {req.status}</Text>
                    <TextInput
                      style={[styles.input, { marginTop: 6, marginBottom: 4 }]}
                      placeholder="Enter E-Gift Voucher Code"
                      placeholderTextColor="#64748B"
                      value={giftCodes[req.id] || ''}
                      onChangeText={(txt) => setGiftCodes((p) => ({ ...p, [req.id]: txt }))}
                    />
                    <TouchableOpacity style={styles.approveBtn} onPress={() => handleApproveGift(req.id)}>
                      <Text style={styles.approveTxt}>APPROVE & DELIVER</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB 5: SECURITY SHIELD */}
        {tab === 'security' && (
          <View>
            <Text style={styles.sectionTitle}>SECURITY25 Anti-Cheat & Protection Status</Text>
            <View style={styles.rowCard}>
              <Text style={styles.rowTitle}>✅ 5-Attempt 24h Owner PIN Lockout: ACTIVE</Text>
            </View>
            <View style={styles.rowCard}>
              <Text style={styles.rowTitle}>✅ Impossible Coins House-Reserve Guard: ACTIVE</Text>
            </View>
            <View style={styles.rowCard}>
              <Text style={styles.rowTitle}>✅ HMAC Score Integrity & Rate Limiter: ACTIVE</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* 5-Tab Bottom Navigation Bar (ADMIN25) */}
      <View style={styles.navBar}>
        {[
          { id: 'users', label: 'Users' },
          { id: 'coins', label: 'M Coins' },
          { id: 'ads', label: 'Ads' },
          { id: 'settings', label: 'Settings' },
          { id: 'security', label: 'Shield' },
        ].map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.navItem, tab === item.id && styles.navItemActive]}
            onPress={() => setTab(item.id)}
          >
            <Text style={[styles.navTxt, tab === item.id && styles.navTxtActive]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05070D' },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerTitle: { color: '#FFD700', fontSize: 13, fontWeight: '900' },
  exitBtn: { backgroundColor: '#7F1D1D', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  exitTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 8, gap: 6 },
  kpiCard: {
    width: '48.8%',
    backgroundColor: '#0F172A',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  kpiVal: { color: '#FFD700', fontSize: 15, fontWeight: '900' },
  kpiLbl: { color: '#94A3B8', fontSize: 10, marginTop: 2 },
  body: { flex: 1, paddingHorizontal: 12 },
  sectionTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', marginVertical: 10 },
  fieldLbl: { color: '#94A3B8', fontSize: 11, fontWeight: '700', marginBottom: 4 },
  input: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 13,
    marginBottom: 10,
  },
  saveBtn: {
    backgroundColor: '#FFD700',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnTxt: { color: '#05070D', fontWeight: '900', fontSize: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  rowTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  rowSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  blockBtn: { backgroundColor: '#991B1B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  unblockBtn: { backgroundColor: '#15803D' },
  blockBtnTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  approveBtn: { backgroundColor: '#22C55E', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  approveTxt: { color: '#05070D', fontWeight: '900', fontSize: 11 },
  navBar: {
    flexDirection: 'row',
    backgroundColor: '#0B1120',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingVertical: 8,
  },
  navItem: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  navItemActive: { borderTopWidth: 2, borderTopColor: '#FFD700' },
  navTxt: { color: '#64748B', fontSize: 11, fontWeight: '800' },
  navTxtActive: { color: '#FFD700' },
});

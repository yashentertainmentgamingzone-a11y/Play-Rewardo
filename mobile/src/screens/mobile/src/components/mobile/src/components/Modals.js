import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView,
  Switch, Alert, ActivityIndicator, Linking
} from 'react-native';
import { api } from '../services/api';
import {
  DEFAULT_BRANDS,
  DEFAULT_VOUCHERS,
  calculateRequiredCoins,
} from '../config/constants';

export default function Modals({
  visibleModal,
  onClose,
  user,
  config,
  onRefresh,
  onLogout,
  onTriggerOwnerPin,
}) {
  const [statsTab, setStatsTab] = useState('my');
  const [leaderboard, setLeaderboard] = useState([]);
  const [giftsList, setGiftsList] = useState([]);
  const [loading, setLoading] = useState(false);

  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const [selectedBrand, setSelectedBrand] = useState(null);
  const [redeeming, setRedeeming] = useState(false);

  const [soundOn, setSoundOn] = useState(true);
  const [hapticsOn, setHapticsOn] = useState(true);
  const [notifOn, setNotifOn] = useState(true);

  const tapCountRef = useRef(0);
  const tapTimerRef = useRef(null);

  const brands = config?.brands?.length ? config.brands : DEFAULT_BRANDS;
  const vouchers = config?.vouchers?.length ? config.vouchers : DEFAULT_VOUCHERS;
  const ecpm = config?.live_ecpm || 100;
  const userCoins = Number(user?.m_coins || 0);

  useEffect(() => {
    if (visibleModal === 'stats') {
      setLoading(true);
      api.getLeaderboard()
        .then((res) => setLeaderboard(res?.leaderboard || []))
        .catch(() => {})
        .finally(() => setLoading(false));
    } else if (visibleModal === 'gifts') {
      setLoading(true);
      api.getMyGifts(user.id)
        .then((res) => setGiftsList(res?.gifts || []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [visibleModal, user?.id]);

  const handleVersionTap = () => {
    tapCountRef.current += 1;
    clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 2000);

    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onTriggerOwnerPin();
    }
  };

  const handleConfirmRedeem = async () => {
    if (!selectedVoucher || !selectedBrand) {
      Alert.alert('బ్రాండ్ ఎంచుకోండి', 'దయచేసి ముందుగా ఒక వోచర్ బ్రాండ్ ఎంచుకోండి.');
      return;
    }
    setRedeeming(true);
    try {
      await api.redeemVoucher({
        user_id: user.id,
        voucher_amount: selectedVoucher.amount,
        brand: selectedBrand,
      });
      setSelectedVoucher(null);
      setSelectedBrand(null);
      Alert.alert(
        'అభ్యర్థన పంపబడింది!',
        'Your request has been sent! +7 రోజుల IST వెరిఫికేషన్ కౌంట్‌డౌన్ కోసం My Gifts చూడండి.'
      );
      const res = await api.getMyGifts(user.id);
      setGiftsList(res?.gifts || []);
      onRefresh();
    } catch (err) {
      Alert.alert('రిడీమ్ విఫలమైంది', err.message || 'తగినన్ని M Coins లేవు.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'మీ ఖాతా మరియు M Coins బ్యాలెన్స్‌ను శాశ్వతంగా తొలగించాలనుకుంటున్నారా?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteAccount(user.id);
            } catch (_) {}
            onLogout();
          },
        },
      ]
    );
  };

  if (!visibleModal || visibleModal === 'pin') return null;

  return (
    <Modal visible={Boolean(visibleModal)} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeTxt}>✕</Text>
          </TouchableOpacity>

          {visibleModal === 'stats' && (
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>Player Stats & Leaderboard</Text>
              <View style={styles.tabRow}>
                <TouchableOpacity
                  style={[styles.tabBtn, statsTab === 'my' && styles.tabBtnActive]}
                  onPress={() => setStatsTab('my')}
                >
                  <Text style={styles.tabTxt}>My Stats</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tabBtn, statsTab === 'top10' && styles.tabBtnActive]}
                  onPress={() => setStatsTab('top10')}
                >
                  <Text style={styles.tabTxt}>Top 10 Players</Text>
                </TouchableOpacity>
              </View>

              {statsTab === 'my' ? (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={styles.statGrid}>
                    <View style={styles.statBox}>
                      <Text style={styles.statVal}>{userCoins.toLocaleString()}</Text>
                      <Text style={styles.statLbl}>Current M Coins</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statVal}>
                        {Number(user?.total_coins_won || userCoins).toLocaleString()}
                      </Text>
                      <Text style={styles.statLbl}>Lifetime M Coins</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statVal}>{user?.games_played || 0}</Text>
                      <Text style={styles.statLbl}>Games Played</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statVal}>{user?.referral_code || 'YASH25'}</Text>
                      <Text style={styles.statLbl}>Referral Code (+{config?.referral_bonus || 25})</Text>
                    </View>
                  </View>
                </ScrollView>
              ) : (
                <ScrollView showsVerticalScrollIndicator={false}>
                  {loading ? (
                    <ActivityIndicator color="#FFD700" style={{ marginTop: 20 }} />
                  ) : leaderboard.length === 0 ? (
                    <Text style={styles.emptyTxt}>Top 10 బోర్డులో #1 స్థానం కోసం ఆడండి!</Text>
                  ) : (
                    leaderboard.map((item, idx) => (
                      <View key={item.id || idx} style={styles.leaderRow}>
                        <Text style={styles.rankTxt}>#{idx + 1}</Text>
                        <Text style={styles.leaderName}>{item.nickname || 'Player'}</Text>
                        <Text style={styles.leaderCoins}>
                          {Number(item.m_coins || 0).toLocaleString()} M
                        </Text>
                      </View>
                    ))
                  )}
                </ScrollView>
              )}
            </View>
          )}

          {visibleModal === 'gifts' && (
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>E-Gift Vouchers & My Gifts</Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.brandStrip}>
                {brands.map((b, i) => {
                  const name = typeof b === 'string' ? b : b.name;
                  return (
                    <View key={i} style={styles.brandChip}>
                      <Text style={styles.brandChipTxt}>{name}</Text>
                    </View>
                  );
                })}
              </ScrollView>

              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.sectionSub}>Available Sequential Vouchers</Text>
                {vouchers.map((v, idx) => {
                  const req = calculateRequiredCoins(v.amount, ecpm);
                  const unlocked = userCoins >= req;
                  return (
                    <View key={idx} style={styles.redeemRow}>
                      <View>
                        <Text style={styles.redeemAmt}>
                          Voucher {idx + 1}: ₹{Number(v.amount).toLocaleString()}
                        </Text>
                        <Text style={styles.redeemStatus}>
                          {unlocked ? 'Unlocked & Ready to Claim' : `${Math.min(99, Math.floor((userCoins / req) * 100))}% Completed`}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[styles.claimBtn, !unlocked && styles.claimBtnDisabled]}
                        disabled={!unlocked}
                        onPress={() => {
                          setSelectedVoucher(v);
                          setSelectedBrand(typeof brands[0] === 'string' ? brands[0] : brands[0]?.name);
                        }}
                      >
                        <Text style={styles.claimBtnTxt}>{unlocked ? 'REDEEM' : 'LOCKED'}</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                {selectedVoucher && (
                  <View style={styles.brandModalBox}>
                    <Text style={styles.brandSelectTitle}>
                      ₹{selectedVoucher.amount} E-Gift Voucher కోసం బ్రాండ్ ఎంచుకోండి
                    </Text>
                    <View style={styles.brandGrid}>
                      {brands.map((b, idx) => {
                        const name = typeof b === 'string' ? b : b.name;
                        const active = selectedBrand === name;
                        return (
                          <TouchableOpacity
                            key={idx}
                            style={[styles.brandChoice, active && styles.brandChoiceActive]}
                            onPress={() => setSelectedBrand(name)}
                          >
                            <Text style={styles.brandChoiceTxt}>{name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Text style={styles.warningTxt}>
                      ⚠️ రిడీమ్ చేస్తే, మీ M Coins ప్రోగ్రెస్ మొదటి నుండి తిరిగి ప్రారంభమవుతుంది.
                    </Text>
                    <View style={styles.confirmRow}>
                      <TouchableOpacity
                        style={styles.cancelSmall}
                        onPress={() => setSelectedVoucher(null)}
                      >
                        <Text style={styles.cancelSmallTxt}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.confirmSmall}
                        onPress={handleConfirmRedeem}
                        disabled={redeeming}
                      >
                        <Text style={styles.confirmSmallTxt}>
                          {redeeming ? 'Sending...' : 'Confirm Redeem'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <Text style={[styles.sectionSub, { marginTop: 14 }]}>My Gifts History</Text>
                {giftsList.length === 0 ? (
                  <Text style={styles.emptyTxt}>ఇంకా వోచర్ అభ్యర్థనలు లేవు.</Text>
                ) : (
                  giftsList.map((g, idx) => (
                    <View key={g.id || idx} style={styles.giftHistoryCard}>
                      <View style={styles.giftHistTop}>
                        <Text style={styles.giftBrand}>
                          {g.brand} • ₹{g.voucher_amount}
                        </Text>
                        <Text style={styles.giftBadge}>{g.status || 'Verifying (+7d IST)'}</Text>
                      </View>
                      <Text style={styles.giftCountdown}>
                        {g.voucher_code
                          ? `Gift Code: ${g.voucher_code}`
                          : `Visible After: ${g.unlock_ist_display || '+7 Days IST Verification'}`}
                      </Text>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          )}

          {visibleModal === 'settings' && (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Settings</Text>

              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>Sound Effects & Music</Text>
                <Switch value={soundOn} onValueChange={setSoundOn} thumbColor="#FFD700" />
              </View>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>Vibration & Haptics</Text>
                <Switch value={hapticsOn} onValueChange={setHapticsOn} thumbColor="#FFD700" />
              </View>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>Push Notifications</Text>
                <Switch value={notifOn} onValueChange={setNotifOn} thumbColor="#FFD700" />
              </View>

              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => Linking.openURL('https://yashentertainments.com').catch(() => {})}
              >
                <Text style={styles.linkTxt}>Privacy Policy</Text>
                <Text style={styles.arrow}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => Linking.openURL('https://yashentertainments.com').catch(() => {})}
              >
                <Text style={styles.linkTxt}>Terms of Service</Text>
                <Text style={styles.arrow}>›</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
                <Text style={styles.logoutTxt}>Logout</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteAccount}>
                <Text style={styles.deleteTxt}>Delete Account</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleVersionTap} activeOpacity={1} style={styles.versionWrap}>
                <Text style={styles.versionTxt}>App Version v1.0.0 • Yash Entertainments</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '82%',
    backgroundColor: '#0B1120',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    borderTopWidth: 1.5,
    borderColor: '#1E293B',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  closeTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 13 },
  modalTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', marginBottom: 14 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#111827',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#1D4ED8' },
  tabTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: {
    width: '48%',
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  statVal: { color: '#FFD700', fontSize: 18, fontWeight: '900' },
  statLbl: { color: '#94A3B8', fontSize: 11, marginTop: 4 },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  rankTxt: { color: '#FFD700', fontWeight: '900', width: 34 },
  leaderName: { color: '#FFFFFF', flex: 1, fontWeight: '700' },
  leaderCoins: { color: '#4ADE80', fontWeight: '800' },
  emptyTxt: { color: '#64748B', fontSize: 12, textAlign: 'center', marginVertical: 14 },
  brandStrip: { maxHeight: 38, marginBottom: 12 },
  brandChip: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  brandChipTxt: { color: '#FFD700', fontSize: 11, fontWeight: '800' },
  sectionSub: { color: '#94A3B8', fontSize: 12, fontWeight: '800', marginBottom: 8 },
  redeemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#111827',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  redeemAmt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  redeemStatus: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  claimBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  claimBtnDisabled: { backgroundColor: '#1E293B' },
  claimBtnTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 11 },
  brandModalBox: {
    backgroundColor: '#172033',
    borderRadius: 14,
    padding: 14,
    marginVertical: 10,
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  brandSelectTitle: { color: '#FFD700', fontSize: 13, fontWeight: '800', marginBottom: 10 },
  brandGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  brandChoice: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
  },
  brandChoiceActive: { borderColor: '#FFD700', backgroundColor: '#29220A' },
  brandChoiceTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  warningTxt: { color: '#FBBF24', fontSize: 11, marginBottom: 10 },
  confirmRow: { flexDirection: 'row', gap: 10 },
  cancelSmall: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelSmallTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  confirmSmall: {
    flex: 1,
    backgroundColor: '#FFD700',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmSmallTxt: { color: '#05070D', fontWeight: '900', fontSize: 12 },
  giftHistoryCard: {
    backgroundColor: '#111827',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  giftHistTop: { flexDirection: 'row', justifyContent: 'space-between' },
  giftBrand: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  giftBadge: { color: '#38BDF8', fontSize: 11, fontWeight: '700' },
  giftCountdown: { color: '#FBBF24', fontSize: 11, marginTop: 4 },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#111827',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  settingLabel: { color: '#E2E8F0', fontSize: 13, fontWeight: '700' },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#111827',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
  },
  linkTxt: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  arrow: { color: '#64748B', fontSize: 16, fontWeight: '800' },
  logoutBtn: {
    backgroundColor: '#1E293B',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  logoutTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  deleteBtn: {
    backgroundColor: '#3F1219',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#991B1B',
  },
  deleteTxt: { color: '#FCA5A5', fontWeight: '800', fontSize: 13 },
  versionWrap: { alignItems: 'center', paddingVertical: 18 },
  versionTxt: { color: '#64748B', fontSize: 11, fontWeight: '700' },
});

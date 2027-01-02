import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Share,
  ActivityIndicator,
} from 'react-native';
import { api } from '../services/api';

const BRAND_LOGOS = [
  { id: 'amazon', name: 'Amazon Pay', badge: 'A', color: '#FF9900' },
  { id: 'flipkart', name: 'Flipkart', badge: 'F', color: '#2874F0' },
  { id: 'blinkit', name: 'Blinkit', badge: 'B', color: '#F8CB46' },
  { id: 'zepto', name: 'Zepto', badge: 'Z', color: '#7C3AED' },
  { id: 'zomato', name: 'Zomato', badge: 'Zm', color: '#E23744' },
  { id: 'district', name: 'District', badge: 'D', color: '#10B981' },
];

const DEFAULT_TIERS = [
  { id: 1, title: 'E-Gift Voucher 1', rupee_value: 10, target_coins: 1000 },
  { id: 2, title: 'E-Gift Voucher 2', rupee_value: 100, target_coins: 10000 },
  { id: 3, title: 'E-Gift Voucher 3', rupee_value: 500, target_coins: 50000 },
  { id: 4, title: 'E-Gift Voucher 4', rupee_value: 1500, target_coins: 150000 },
  { id: 5, title: 'E-Gift Voucher 5', rupee_value: 5000, target_coins: 500000 },
  { id: 6, title: 'E-Gift Voucher 6', rupee_value: 10000, target_coins: 1000000 },
];

export default function Modals({
  visibleModal,
  onClose,
  user,
  config,
  onRefresh,
  onLogout,
  onTriggerOwnerPin,
}) {
  const [selectedBrand, setSelectedBrand] = useState('Amazon Pay');
  const [selectedTier, setSelectedTier] = useState(null);
  const [redeemNotice, setRedeemNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingLb, setLoadingLb] = useState(false);

  const tapCountRef = useRef(0);
  const tapTimerRef = useRef(null);

  useEffect(() => {
    if (visibleModal === 'stats') {
      setLoadingLb(true);
      api
        .getLeaderboard()
        .then((list) => setLeaderboard(Array.isArray(list) ? list : []))
        .catch(() => setLeaderboard([]))
        .finally(() => setLoadingLb(false));
    }
    if (visibleModal === 'gifts') {
      setRedeemNotice('');
    }
  }, [visibleModal]);

  // Do not mount anything when closed -> zero Dashboard memory/crash overhead
  if (!visibleModal) return null;

  const safeUser = user && typeof user === 'object' ? user : {};
  const safeConfig = config && typeof config === 'object' ? config : {};
  const coins = Number(safeUser.m_coins ?? safeUser.coins ?? 0) || 0;

  const tiers =
    Array.isArray(safeConfig.tiers) && safeConfig.tiers.length > 0
      ? safeConfig.tiers
      : DEFAULT_TIERS;

  const brands =
    Array.isArray(safeConfig.brands) && safeConfig.brands.length > 0
      ? safeConfig.brands.map((b, i) => ({
          id: b.id || `b_${i}`,
          name: b.name || 'Brand',
          badge: (b.name || 'B')[0].toUpperCase(),
          color: BRAND_LOGOS[i % BRAND_LOGOS.length].color,
        }))
      : BRAND_LOGOS;

  const handleVersionTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 2000);

    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      if (onClose) onClose();
      if (onTriggerOwnerPin) onTriggerOwnerPin();
    }
  };

  const handleShareReferral = async () => {
    try {
      await Share.share({
        message: `Play CubeGrid: Block Puzzle by Yash Entertainments & collect M Coins! Use my Referral Code: ${
          safeUser.referral_code || 'YG2027'
        }`,
      });
    } catch {}
  };

  const handleRedeem = async (tier) => {
    const reqCoins = Number(tier.target_coins || 10000);
    if (coins < reqCoins) {
      Alert.alert(
        'Insufficient M Coins',
        `You need ${reqCoins.toLocaleString()} M Coins to redeem ₹${tier.rupee_value} ${selectedBrand} E-Gift Voucher.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.redeemVoucher({
        uid: safeUser.uid || safeUser.id,
        brand_name: selectedBrand,
        tier_id: tier.id,
      });
      setRedeemNotice(
        res?.message ||
          'Your request has been sent! Visit the Gifts icon for your redeem request.'
      );
      if (onRefresh) onRefresh();
    } catch (err) {
      Alert.alert('Redeem Error', err.message || 'Could not process request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to permanently delete your CubeGrid account?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteAccount(safeUser.uid || safeUser.id);
            } catch {}
            if (onLogout) onLogout();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={!!visibleModal} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeTxt}>✕</Text>
          </TouchableOpacity>

          {/* SETTINGS MODAL */}
          {visibleModal === 'settings' && (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.title}>SETTINGS & PROFILE</Text>
              <View style={styles.profileBox}>
                <Text style={styles.nick}>{safeUser.nickname || 'Player'}</Text>
                <Text style={styles.sub}>
                  M Coins: {coins.toLocaleString()} • Referral Code: {safeUser.referral_code || 'YG2027'}
                </Text>
              </View>

              <TouchableOpacity style={styles.actionBtn} onPress={handleShareReferral}>
                <Text style={styles.actionBtnTxt}>
                  INVITE FRIENDS (+{safeConfig.referral_bonus_coins || 25} M COINS)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#1E293B' }]}
                onPress={onLogout}
              >
                <Text style={[styles.actionBtnTxt, { color: '#FFF' }]}>LOGOUT</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#3F1219' }]}
                onPress={handleDeleteAccount}
              >
                <Text style={[styles.actionBtnTxt, { color: '#FF4D4F' }]}>DELETE ACCOUNT</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleVersionTap} activeOpacity={1} style={styles.verWrap}>
                <Text style={styles.verTxt}>App Version v1.0.0</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* STATS & LEADERBOARD MODAL */}
          {visibleModal === 'stats' && (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.title}>MY STATS & TOP 10</Text>
              <View style={styles.statGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statLbl}>M COINS</Text>
                  <Text style={styles.statVal}>{coins.toLocaleString()}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLbl}>GAMES PLAYED</Text>
                  <Text style={styles.statVal}>{safeUser.games_played || 0}</Text>
                </View>
              </View>

              <Text style={styles.secHeading}>TOP 10 M-COIN LEADERS</Text>
              {loadingLb ? (
                <ActivityIndicator color="#FFD700" style={{ marginVertical: 16 }} />
              ) : (
                leaderboard.map((item, index) => (
                  <View key={item.uid || index} style={styles.lbRow}>
                    <Text style={styles.lbRank}>#{index + 1}</Text>
                    <Text style={styles.lbName} numberOfLines={1}>
                      {item.nickname || 'Player'}
                    </Text>
                    <Text style={styles.lbCoins}>
                      {Number(item.m_coins || 0).toLocaleString()} M
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          )}

          {/* GIFTS & 6-BRAND E-VOUCHER REDEEM MODAL */}
          {visibleModal === 'gifts' && (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.title}>E-GIFT VOUCHERS</Text>
              <Text style={styles.sub}>Select Brand & Redeem Your M Coins</Text>

              <View style={styles.brandGrid}>
                {brands.map((b) => {
                  const active = selectedBrand === b.name;
                  return (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => setSelectedBrand(b.name)}
                      style={[
                        styles.brandPill,
                        active && { borderColor: '#FFD700', backgroundColor: '#1E273B' },
                      ]}
                    >
                      <View style={[styles.brandBadge, { backgroundColor: b.color }]}>
                        <Text style={styles.brandBadgeTxt}>{b.badge}</Text>
                      </View>
                      <Text style={styles.brandName}>{b.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {redeemNotice ? (
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeTxt}>{redeemNotice}</Text>
                </View>
              ) : null}

              {tiers.map((tier, idx) => {
                const reqCoins = Number(tier.target_coins || 10000);
                const canRedeem = coins >= reqCoins;
                return (
                  <View key={tier.id || idx} style={styles.tierRow}>
                    <View>
                      <Text style={styles.tierTitle}>
                        {tier.title || `E-Gift Voucher ${idx + 1}`} — ₹{tier.rupee_value}
                      </Text>
                      <Text style={styles.tierSub}>
                        Target: {reqCoins.toLocaleString()} M Coins
                      </Text>
                    </View>
                    <TouchableOpacity
                      disabled={submitting}
                      onPress={() => {
                        setSelectedTier(tier);
                        handleRedeem(tier);
                      }}
                      style={[
                        styles.redeemBtn,
                        !canRedeem && { backgroundColor: '#1E293B' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.redeemBtnTxt,
                          !canRedeem && { color: '#94A3B8' },
                        ]}
                      >
                        {canRedeem ? 'REDEEM' : 'LOCKED'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}

              {Array.isArray(safeUser.gifts) && safeUser.gifts.length > 0 && (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.secHeading}>MY REDEEM HISTORY</Text>
                  {safeUser.gifts.map((g, i) => (
                    <View key={g.id || i} style={styles.histRow}>
                      <Text style={styles.histTxt}>
                        {g.brand_name} ₹{g.rupee_value} • {g.status}
                      </Text>
                      {g.gift_code ? (
                        <Text style={styles.codeTxt}>Code: {g.gift_code}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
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
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '84%',
    backgroundColor: '#0F1626',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    borderTopWidth: 1.5,
    borderColor: '#FFD700',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  closeTxt: { color: '#FFF', fontWeight: '900', fontSize: 13 },
  title: { color: '#FFD700', fontSize: 18, fontWeight: '900', marginBottom: 6 },
  sub: { color: '#94A3B8', fontSize: 12, marginBottom: 14 },
  profileBox: {
    backgroundColor: '#162038',
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  nick: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  actionBtn: {
    backgroundColor: '#FFD700',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  actionBtnTxt: { color: '#05070D', fontWeight: '900', fontSize: 13 },
  verWrap: { paddingVertical: 14, alignItems: 'center' },
  verTxt: { color: '#64748B', fontSize: 12, fontWeight: '700' },
  statGrid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: '#162038',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  statLbl: { color: '#94A3B8', fontSize: 10, fontWeight: '800' },
  statVal: { color: '#FFD700', fontSize: 18, fontWeight: '900', marginTop: 2 },
  secHeading: { color: '#FFF', fontSize: 13, fontWeight: '800', marginBottom: 8 },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141C2E',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
  },
  lbRank: { color: '#FFD700', fontWeight: '900', width: 32 },
  lbName: { color: '#FFF', flex: 1, fontWeight: '700' },
  lbCoins: { color: '#00E676', fontWeight: '800' },
  brandGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141C2E',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#263248',
  },
  brandBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  brandBadgeTxt: { color: '#FFF', fontSize: 10, fontWeight: '900' },
  brandName: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  noticeBox: {
    backgroundColor: '#0D2818',
    borderColor: '#00E676',
    borderWidth: 1,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  noticeTxt: { color: '#00E676', fontSize: 12, fontWeight: '700' },
  tierRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#141C2E',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  tierTitle: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  tierSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  redeemBtn: {
    backgroundColor: '#FFD700',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  redeemBtnTxt: { color: '#05070D', fontSize: 11, fontWeight: '900' },
  histRow: {
    backgroundColor: '#141C2E',
    padding: 10,
    borderRadius: 8,
    marginBottom: 6,
  },
  histTxt: { color: '#E2E8F0', fontSize: 12, fontWeight: '700' },
  codeTxt: { color: '#FFD700', fontSize: 12, fontWeight: '900', marginTop: 2 },
});


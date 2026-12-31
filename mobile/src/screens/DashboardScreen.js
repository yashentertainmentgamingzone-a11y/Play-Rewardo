import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Image,
  Modal,
  Animated,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { API_BASE_URL, APP_NAME, COMPANY_NAME } from '../config/constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DEFAULT_VOUCHERS = [
  { id: 'v1', label: 'E-Gift Voucher 1', amount: 100 },
  { id: 'v2', label: 'E-Gift Voucher 2', amount: 250 },
  { id: 'v3', label: 'E-Gift Voucher 3', amount: 500 },
  { id: 'v4', label: 'E-Gift Voucher 4', amount: 1500 },
  { id: 'v5', label: 'E-Gift Voucher 5', amount: 5000 },
  { id: 'v6', label: 'E-Gift Voucher 6', amount: 10000 },
];

export default function DashboardScreen({ navigation, user, onLogout }) {
  const [coins, setCoins] = useState(user?.coins || 0);
  const [ecpm, setEcpm] = useState(100);
  const [vouchers, setVouchers] = useState(DEFAULT_VOUCHERS);
  const [activeVoucherIndex, setActiveVoucherIndex] = useState(0);
  const [winnerPopup, setWinnerPopup] = useState(null);
  const [showWinnerModal, setShowWinnerModal] = useState(false);
  const [paused, setPaused] = useState(false);
  const [bannerTick, setBannerTick] = useState(0);
  const [loadingConfig, setLoadingConfig] = useState(false);

  const avatarBounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(avatarBounce, {
          toValue: -4,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(avatarBounce, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [avatarBounce]);

  useEffect(() => {
    const interval = setInterval(() => {
      setBannerTick((prev) => prev + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const syncDashboardData = async () => {
      setLoadingConfig(true);
      try {
        const [configRes, profileRes] = await Promise.allSettled([
          api.get('/api/config'),
          api.get('/api/user/profile'),
        ]);

        if (!isMounted) return;

        if (configRes.status === 'fulfilled' && configRes.value?.data) {
          const cfg = configRes.value.data;
          if (cfg.ecpm) setEcpm(Number(cfg.ecpm));
          if (Array.isArray(cfg.voucher_tiers) && cfg.voucher_tiers.length > 0) {
            setVouchers(cfg.voucher_tiers);
          }
          if (cfg.winner_popup?.enabled && cfg.winner_popup?.image_url) {
            const seenFlag = await AsyncStorage.getItem('winner_popup_seen_session');
            if (!seenFlag) {
              setWinnerPopup(cfg.winner_popup);
              setShowWinnerModal(true);
              await AsyncStorage.setItem('winner_popup_seen_session', '1');
            }
          }
        }

        if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
          const latestCoins = profileRes.value.data.coins ?? coins;
          setCoins(latestCoins);
        }
      } catch (err) {
        // Non-blocking fallback to cached local state
      } finally {
        if (isMounted) setLoadingConfig(false);
      }
    };

    syncDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  // 40% combined user revenue pool (35% base + 5% skill)
  const userPoolRupees = (coins / 1000) * ecpm * 0.4;
  const activeVoucher = vouchers[activeVoucherIndex] || vouchers[0];
  const rawProgress = activeVoucher?.amount
    ? (userPoolRupees / activeVoucher.amount) * 100
    : 0;
  const progressPercent = Math.min(100, Math.max(0, Math.round(rawProgress)));
  const isCurrentUnlocked = progressPercent >= 100;

  useEffect(() => {
    if (isCurrentUnlocked && activeVoucherIndex < vouchers.length - 1) {
      setActiveVoucherIndex((prev) => prev + 1);
    }
  }, [isCurrentUnlocked, activeVoucherIndex, vouchers.length]);

  const handleStartGame = (mode) => {
    if (paused) {
      setPaused(false);
    }
    navigation.navigate('Game', {
      mode,
      currentCoins: coins,
      activeVoucher,
    });
  };

  const handleExitApp = () => {
    Alert.alert(
      'Exit Game',
      'Do you want to pause or sign out of CubeGrid?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: () => {
            if (onLogout) onLogout();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#05070D" />

      {/* Top Header Bar: User M Coins & Pause/Exit Controls */}
      <View style={styles.topBar}>
        <View style={styles.coinPill}>
          <View style={styles.mCoinBadge}>
            <Text style={styles.mCoinLetter}>M</Text>
          </View>
          <Text style={styles.coinValue}>{coins.toLocaleString()}</Text>
        </View>

        <Text style={styles.brandTitle} numberOfLines={1}>
          {APP_NAME || 'CUBEGRID'}
        </Text>

        <View style={styles.controlRow}>
          <TouchableOpacity
            style={[styles.iconControlBtn, paused && styles.iconControlActive]}
            onPress={() => setPaused((p) => !p)}
          >
            <Text style={styles.iconControlText}>{paused ? '▶' : '⏸'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconControlBtn} onPress={handleExitApp}>
            <Text style={styles.iconControlText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Top 6 Sequential E-Gift Voucher Cards (No raw target coin numbers) */}
      <View style={styles.voucherGrid}>
        {vouchers.slice(0, 6).map((item, idx) => {
          const active = idx === activeVoucherIndex;
          const unlocked = userPoolRupees >= item.amount;
          return (
            <TouchableOpacity
              key={item.id || idx}
              style={[
                styles.voucherCard,
                active && styles.voucherCardActive,
                unlocked && styles.voucherCardUnlocked,
              ]}
              onPress={() =>
                navigation.navigate('Gifts', {
                  selectedVoucher: item,
                  coins,
                  userPoolRupees,
                })
              }
            >
              <Text style={styles.voucherLabel} numberOfLines={1}>
                {item.label || `Voucher ${idx + 1}`}
              </Text>
              <Text style={styles.voucherAmount}>₹{item.amount}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Flag-Free 36px 3D Avatar Movement Track (Percentage Only) */}
      <View style={styles.trackCard}>
        <View style={styles.trackHeaderRow}>
          <Text style={styles.trackTitle}>
            {activeVoucher?.label} (₹{activeVoucher?.amount})
          </Text>
          <Text style={styles.trackPercent}>{progressPercent}%</Text>
        </View>

        <View style={styles.trackRail}>
          <View style={[styles.trackFill, { width: `${progressPercent}%` }]} />
          <Animated.View
            style={[
              styles.avatar3D,
              {
                left: `${Math.min(88, Math.max(0, progressPercent - 5))}%`,
                transform: [{ translateY: avatarBounce }],
              },
            ]}
          >
            <Text style={styles.avatarWatermark}>M</Text>
          </Animated.View>
        </View>
      </View>

      {/* Two Compact 3D Hero Game Mode Cards */}
      <View style={styles.gamesContainer}>
        <TouchableOpacity
          style={[styles.gameCard, styles.blockkCard]}
          activeOpacity={0.9}
          onPress={() => handleStartGame('BLOCKK_BLAST')}
        >
          <View style={styles.gameArtworkBadge}>
            <Text style={styles.gameEmoji}>🟦🟨🟥</Text>
          </View>
          <View style={styles.gameCardInfo}>
            <Text style={styles.gameTitle}>BLOCKK BLAST</Text>
            <Text style={styles.gameSubtitle}>3D Isometric Neon Blast</Text>
          </View>
          <View style={styles.playBtnCyan}>
            <Text style={styles.playBtnText}>PLAY</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.gameCard, styles.colourCard]}
          activeOpacity={0.9}
          onPress={() => handleStartGame('COLOUR_CRUSH')}
        >
          <View style={styles.gameArtworkBadge}>
            <Text style={styles.gameEmoji}>💎🔮✨</Text>
          </View>
          <View style={styles.gameCardInfo}>
            <Text style={styles.gameTitle}>COLOUR CRUSH</Text>
            <Text style={styles.gameSubtitle}>3D Rainbow Crystal Cascade</Text>
          </View>
          <View style={styles.playBtnMagenta}>
            <Text style={styles.playBtnText}>PLAY</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Prominent STATS and GIFTS Action Pills */}
      <View style={styles.utilityRow}>
        <TouchableOpacity
          style={styles.utilityPill}
          onPress={() => navigation.navigate('Stats', { coins, userPoolRupees })}
        >
          <Text style={styles.utilityIcon}>📊</Text>
          <Text style={styles.utilityLabel}>STATS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.utilityPill, styles.giftsPill]}
          onPress={() =>
            navigation.navigate('Gifts', {
              selectedVoucher: activeVoucher,
              coins,
              userPoolRupees,
            })
          }
        >
          <Text style={styles.utilityIcon}>🎁</Text>
          <Text style={styles.utilityLabel}>GIFTS</Text>
        </TouchableOpacity>
      </View>

      {/* Persistent 50px Bottom Banner Ad Container (Zero-Blank Guard) */}
      <View style={styles.bottomBanner}>
        <Text style={styles.bannerBrand}>
          {COMPANY_NAME || 'Yash Entertainments'} • Play & Win E-Gift Vouchers
        </Text>
        {loadingConfig ? (
          <ActivityIndicator size="small" color="#FFD700" />
        ) : (
          <Text style={styles.bannerBadge}>LIVE #{bannerTick + 1}</Text>
        )}
      </View>

      {/* Optional 3cm x 3cm Winner Proof Popup */}
      <Modal
        visible={showWinnerModal && Boolean(winnerPopup)}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWinnerModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.winnerModalCard}>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowWinnerModal(false)}
            >
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>
            <Text style={styles.winnerTitle}>
              {winnerPopup?.title || 'Recent Voucher Winner'}
            </Text>
            {winnerPopup?.image_url ? (
              <Image
                source={{ uri: winnerPopup.image_url }}
                style={styles.winnerProofImage}
                resizeMode="cover"
              />
            ) : null}
            <Text style={styles.winnerCaption}>
              {winnerPopup?.caption || 'Verified E-Gift Voucher Payout'}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070D',
    paddingTop: 10,
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121829',
    borderWidth: 1,
    borderColor: '#FFD700',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  mCoinBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  mCoinLetter: {
    color: '#05070D',
    fontWeight: '900',
    fontSize: 13,
  },
  coinValue: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 1,
    maxWidth: SCREEN_WIDTH * 0.36,
  },
  controlRow: {
    flexDirection: 'row',
    gap: 8,
  },
  iconControlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#141B2D',
    borderWidth: 1,
    borderColor: '#2A3550',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconControlActive: {
    borderColor: '#FFD700',
  },
  iconControlText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  voucherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 6,
  },
  voucherCard: {
    width: '32%',
    backgroundColor: '#0F1524',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: '#1F2A44',
    alignItems: 'center',
  },
  voucherCardActive: {
    borderColor: '#FFD700',
    backgroundColor: '#192138',
  },
  voucherCardUnlocked: {
    borderColor: '#22C55E',
  },
  voucherLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '600',
  },
  voucherAmount: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  trackCard: {
    backgroundColor: '#0E1422',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#23304D',
  },
  trackHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  trackTitle: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  trackPercent: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '900',
  },
  trackRail: {
    height: 22,
    backgroundColor: '#1A233A',
    borderRadius: 11,
    justifyContent: 'center',
    position: 'relative',
  },
  trackFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 11,
  },
  avatar3D: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFD700',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  avatarWatermark: {
    color: '#05070D',
    fontWeight: '900',
    fontSize: 15,
  },
  gamesContainer: {
    gap: 10,
  },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1.5,
  },
  blockkCard: {
    backgroundColor: '#0C1B33',
    borderColor: '#38BDF8',
  },
  colourCard: {
    backgroundColor: '#221036',
    borderColor: '#E879F9',
  },
  gameArtworkBadge: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  gameEmoji: {
    fontSize: 18,
  },
  gameCardInfo: {
    flex: 1,
  },
  gameTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  gameSubtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  playBtnCyan: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#7DD3FC',
  },
  playBtnMagenta: {
    backgroundColor: '#C026D3',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F5D0FE',
  },
  playBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  utilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  utilityPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#131C31',
    borderRadius: 24,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 8,
  },
  giftsPill: {
    borderColor: '#FFD700',
    backgroundColor: '#1F1B12',
  },
  utilityIcon: {
    fontSize: 16,
  },
  utilityLabel: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.6,
  },
  bottomBanner: {
    height: 50,
    backgroundColor: '#0D1323',
    borderTopWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  bannerBrand: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },
  bannerBadge: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  winnerModalCard: {
    width: 240,
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  winnerTitle: {
    color: '#FFD700',
    fontWeight: '900',
    fontSize: 14,
    marginTop: 8,
    marginBottom: 10,
    textAlign: 'center',
  },
  winnerProofImage: {
    width: 114,
    height: 114,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 10,
  },
  winnerCaption: {
    color: '#E5E7EB',
    fontSize: 12,
    textAlign: 'center',
  },
});


import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
  Alert,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DEFAULT_VOUCHERS = [
  { id: 'v1', label: 'E-Gift Voucher 1', amount: 100 },
  { id: 'v2', label: 'E-Gift Voucher 2', amount: 250 },
  { id: 'v3', label: 'E-Gift Voucher 3', amount: 500 },
  { id: 'v4', label: 'E-Gift Voucher 4', amount: 1500 },
  { id: 'v5', label: 'E-Gift Voucher 5', amount: 5000 },
  { id: 'v6', label: 'E-Gift Voucher 6', amount: 10000 },
];

export default function DashboardScreen({
  user,
  config,
  onPlayMode,
  onOpenModal,
  onRefresh,
}) {
  const coins = user?.coins || 0;
  const ecpm = Number(config?.live_ecpm || config?.ecpm || 100);
  const vouchers =
    Array.isArray(config?.vouchers) && config.vouchers.length > 0
      ? config.vouchers
      : DEFAULT_VOUCHERS;

  const [activeVoucherIndex, setActiveVoucherIndex] = useState(0);
  const [paused, setPaused] = useState(false);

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
    if (paused) setPaused(false);
    if (onPlayMode) onPlayMode(mode);
  };

  const handleExitPrompt = () => {
    Alert.alert('CubeGrid', 'మీరు Settings ఓపెన్ చేయాలనుకుంటున్నారా?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Settings',
        onPress: () => onOpenModal && onOpenModal('settings'),
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.coinPill}
          onPress={() => onRefresh && onRefresh()}
        >
          <View style={styles.mCoinBadge}>
            <Text style={styles.mCoinLetter}>M</Text>
          </View>
          <Text style={styles.coinValue}>{coins.toLocaleString()}</Text>
        </TouchableOpacity>

        <Text style={styles.brandTitle} numberOfLines={1}>
          CUBEGRID
        </Text>

        <View style={styles.controlRow}>
          <TouchableOpacity
            style={[styles.iconControlBtn, paused && styles.iconControlActive]}
            onPress={() => setPaused((p) => !p)}
          >
            <Text style={styles.iconControlText}>{paused ? '▶' : '⏸'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconControlBtn}
            onPress={() => onOpenModal && onOpenModal('settings')}
          >
            <Text style={styles.iconControlText}>☰</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconControlBtn}
            onPress={handleExitPrompt}
          >
            <Text style={styles.iconControlText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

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
              onPress={() => onOpenModal && onOpenModal('gifts')}
            >
              <Text style={styles.voucherLabel} numberOfLines={1}>
                {item.tier || item.label || `Voucher ${idx + 1}`}
              </Text>
              <Text style={styles.voucherAmount}>₹{item.amount}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.trackCard}>
        <View style={styles.trackHeaderRow}>
          <Text style={styles.trackTitle}>
            {activeVoucher?.tier || activeVoucher?.label || 'E-Gift Voucher'} (₹{activeVoucher?.amount})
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

      <View style={styles.gamesContainer}>
        <TouchableOpacity
          style={[styles.gameCard, styles.blockkCard]}
          activeOpacity={0.9}
          onPress={() => handleStartGame('BLOCKK BLAST')}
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
          onPress={() => handleStartGame('COLOUR CRUSH')}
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

      <View style={styles.utilityRow}>
        <TouchableOpacity
          style={styles.utilityPill}
          onPress={() => onOpenModal && onOpenModal('stats')}
        >
          <Text style={styles.utilityIcon}>📊</Text>
          <Text style={styles.utilityLabel}>STATS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.utilityPill, styles.giftsPill]}
          onPress={() => onOpenModal && onOpenModal('gifts')}
        >
          <Text style={styles.utilityIcon}>🎁</Text>
          <Text style={styles.utilityLabel}>GIFTS</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070D',
    paddingTop: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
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
    maxWidth: SCREEN_WIDTH * 0.32,
  },
  controlRow: {
    flexDirection: 'row',
    gap: 6,
  },
  iconControlBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
    fontSize: 12,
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
});

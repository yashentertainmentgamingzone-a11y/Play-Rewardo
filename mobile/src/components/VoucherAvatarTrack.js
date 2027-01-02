import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';

export default function VoucherAvatarTrack({
  totalCoins = 0,
  tiers = [
    { id: 1, title: 'E-Gift Voucher 1', rupee_value: 100, target_coins: 10000 },
    { id: 2, title: 'E-Gift Voucher 2', rupee_value: 250, target_coins: 25000 },
    { id: 3, title: 'E-Gift Voucher 3', rupee_value: 500, target_coins: 50000 },
    { id: 4, title: 'E-Gift Voucher 4', rupee_value: 1500, target_coins: 150000 },
    { id: 5, title: 'E-Gift Voucher 5', rupee_value: 5000, target_coins: 500000 },
    { id: 6, title: 'E-Gift Voucher 6', rupee_value: 10000, target_coins: 1000000 },
  ],
  compact = false,
}) {
  const normalizedTiers = tiers.map((t, idx) => ({
    id: t.id || idx + 1,
    name: t.title || t.name || `E-Gift Voucher ${idx + 1}`,
    rupees: Number(t.rupee_value ?? t.rupees ?? 100),
    reqCoins: Number(t.target_coins ?? t.required_coins ?? 10000),
  }));

  const activeTier =
    normalizedTiers.find((t) => totalCoins < t.reqCoins) ||
    normalizedTiers[normalizedTiers.length - 1];

  const prevIndex = normalizedTiers.findIndex((t) => t.id === activeTier.id) - 1;
  const floorCoins = prevIndex >= 0 ? normalizedTiers[prevIndex].reqCoins : 0;
  const span = Math.max(activeTier.reqCoins - floorCoins, 1);
  const rawRatio = Math.min(Math.max((totalCoins - floorCoins) / span, 0), 1);

  const animProgress = useRef(new Animated.Value(rawRatio)).current;

  useEffect(() => {
    Animated.timing(animProgress, {
      toValue: rawRatio,
      duration: 650,
      useNativeDriver: false,
    }).start();
  }, [rawRatio]);

  const fillWidth = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['4%', '100%'],
  });

  const avatarLeft = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '88%'],
  });

  return (
    <View style={[styles.wrapper, compact && styles.wrapperCompact]}>
      <View style={styles.headerRow}>
        <Text style={styles.leftLabel}>START</Text>
        <View style={styles.targetBadge}>
          <Text style={styles.targetText}>
            {activeTier.name} (₹{activeTier.rupees.toLocaleString('en-IN')})
          </Text>
        </View>
      </View>

      <View style={styles.trackOuter}>
        <Animated.View style={[styles.trackFill, { width: fillWidth }]} />
        <Animated.View style={[styles.avatarNode, { left: avatarLeft }]}>
          <View style={styles.avatarSphere}>
            <Text style={styles.avatarMark}>M</Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#12151C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#252B36',
  },
  wrapperCompact: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leftLabel: {
    color: '#8E9BAE',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  targetBadge: {
    backgroundColor: '#1F2633',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  targetText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '800',
  },
  trackOuter: {
    height: 14,
    backgroundColor: '#1E232E',
    borderRadius: 10,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 8,
  },
  trackFill: {
    height: '100%',
    backgroundColor: '#00E676',
    borderRadius: 10,
  },
  avatarNode: {
    position: 'absolute',
    top: -11,
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarSphere: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFD700',
    borderWidth: 2.5,
    borderColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
  },
  avatarMark: {
    color: '#111',
    fontSize: 16,
    fontWeight: '900',
  },
});


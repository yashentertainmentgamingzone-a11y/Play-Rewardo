import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { api } from '../services/api';

export default function AdOverlay({ visible, type, duration, config, onFinish }) {
  const [secondsLeft, setSecondsLeft] = useState(duration || 15);
  const [selectedNetwork, setSelectedNetwork] = useState('AdMob');

  const winningNetwork = useMemo(() => {
    const networks = config?.ad_networks || [
      { name: 'AdMob', ecpm: config?.live_ecpm || 110, enabled: true },
      { name: 'AppLovin', ecpm: 105, enabled: true },
      { name: 'Unity Ads', ecpm: 98, enabled: true },
      { name: 'Meta Audience Network', ecpm: 102, enabled: true },
    ];
    const active = networks.filter((n) => n.enabled !== false);
    if (!active.length) return { name: 'AdMob', ecpm: 100 };
    return active.reduce((best, cur) => (Number(cur.ecpm || 0) > Number(best.ecpm || 0) ? cur : best), active[0]);
  }, [config, visible]);

  useEffect(() => {
    if (!visible) return;
    setSelectedNetwork(winningNetwork.name);
    setSecondsLeft(duration || 15);

    api.logBlankAd({ placement: type, network: winningNetwork.name }).catch(() => {});

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [visible, duration, type, winningNetwork.name]);

  if (!visible) return null;

  const isPostRound = type === 'post_round';
  const headline = isPostRound
    ? 'Wait, your score is revealing...'
    : type === 'retry'
    ? 'Preparing Bonus Round...'
    : 'Loading Arena...';

  return (
    <Modal visible={visible} transparent={false} animationType="fade">
      <View style={styles.container}>
        <View style={styles.topHeader}>
          <View style={styles.networkBadge}>
            <Text style={styles.networkText}>
              Mediation: {selectedNetwork} • eCPM ₹{winningNetwork.ecpm}
            </Text>
          </View>

          {secondsLeft > 0 ? (
            <View style={styles.timerPill}>
              <Text style={styles.timerText}>{secondsLeft}s</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.continueBtn} onPress={onFinish}>
              <Text style={styles.continueTxt}>CONTINUE ➔</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.adStage}>
          <View style={styles.coinCircle}>
            <Text style={styles.coinM}>M</Text>
          </View>
          <Text style={styles.revealHeadline}>{headline}</Text>
          <Text style={styles.promoTitle}>CubeGrid: Block Puzzle</Text>
          <Text style={styles.promoDesc}>
            Blast 3D isometric blocks & rainbow jewels to collect M Coins toward Amazon Pay, Flipkart, Blinkit, Zepto, Zomato & District E-Gift Vouchers!
          </Text>

          <View style={styles.unitBox}>
            <Text style={styles.unitLabel}>ACTIVE AD UNIT</Text>
            <Text style={styles.unitValue}>
              {config?.ad_keys?.admob_interstitial_id || 'ca-app-pub-3940256099942544/1033173712'}
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerNote}>
            {secondsLeft > 0
              ? `Your game unlocks in ${secondsLeft} second${secondsLeft === 1 ? '' : 's'}...`
              : 'Ready! Tap Continue above.'}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05070D',
    justifyContent: 'space-between',
    padding: 18,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  networkBadge: {
    backgroundColor: '#111827',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  networkText: { color: '#94A3B8', fontSize: 11, fontWeight: '700' },
  timerPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  timerText: { color: '#FFD700', fontWeight: '900', fontSize: 14 },
  continueBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  continueTxt: { color: '#05070D', fontWeight: '900', fontSize: 13 },
  adStage: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  coinCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 3,
    borderColor: '#B45309',
  },
  coinM: { fontSize: 34, fontWeight: '900', color: '#451A03' },
  revealHeadline: {
    color: '#38BDF8',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  promoTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginBottom: 8 },
  promoDesc: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  unitBox: {
    backgroundColor: '#05070D',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
    width: '100%',
    alignItems: 'center',
  },
  unitLabel: { color: '#64748B', fontSize: 9, fontWeight: '800' },
  unitValue: { color: '#94A3B8', fontSize: 10, marginTop: 2 },
  footer: { alignItems: 'center', marginBottom: 10 },
  footerNote: { color: '#94A3B8', fontSize: 12, fontWeight: '700' },
});

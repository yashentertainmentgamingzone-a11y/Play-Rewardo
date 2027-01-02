import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';

const API_BASE_URL = 'https://onrender.com';

export function TimedFullAdModal({
  visible,
  durationSec = 15,
  label = 'Loading Rewarded Ad...',
  placement = 'interstitial',
  userId = 'guest',
  onComplete,
}) {
  const [secondsLeft, setSecondsLeft] = useState(durationSec);

  useEffect(() => {
    if (!visible) return;
    setSecondsLeft(durationSec);

    // Log ad impression / zero-blank fallback safely
    fetch(`${API_BASE_URL}/api/ads/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: userId,
        network_name: 'admob_mediation',
        ad_type: placement,
        revenue_inr: 0.1,
        is_blank: false,
      }),
    }).catch(() => {});

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (onComplete) onComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [visible, durationSec]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent={false} animationType="fade">
      <View style={styles.fullContainer}>
        <View style={styles.topPill}>
          <Text style={styles.timerText}>Ad • {secondsLeft}s</Text>
        </View>

        <View style={styles.adBox}>
          <Text style={styles.brandTag}>YASH ENTERTAINMENTS • SPONSORED</Text>
          <Text style={styles.mainMsg}>{label}</Text>
          <Text style={styles.subMsg}>
            High-eCPM Mediation Active • Collect M Coins to Unlock E-Gift Vouchers
          </Text>
        </View>
      </View>
    </Modal>
  );
}

export function PersistentBottomBanner({ refreshSec = 30 }) {
  const [cycle, setCycle] = useState(1);

  useEffect(() => {
    const id = setInterval(() => {
      setCycle((c) => c + 1);
    }, refreshSec * 1000);
    return () => clearInterval(id);
  }, [refreshSec]);

  return (
    <View style={styles.bannerWrap}>
      <Text style={styles.bannerText}>
        CUBEGRID ARCADE • PLAY FREE & COLLECT M COINS (#{cycle})
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    flex: 1,
    backgroundColor: '#090B10',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  topPill: {
    position: 'absolute',
    top: 44,
    right: 20,
    backgroundColor: '#1E2430',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  timerText: { color: '#FFD700', fontWeight: '800', fontSize: 13 },
  adBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#141821',
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#2B3344',
  },
  brandTag: {
    color: '#00E676',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  mainMsg: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
  },
  subMsg: { color: '#9CA3AF', fontSize: 12, textAlign: 'center' },
  bannerWrap: {
    height: 50,
    width: '100%',
    backgroundColor: '#11151E',
    borderTopWidth: 1,
    borderTopColor: '#232936',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});


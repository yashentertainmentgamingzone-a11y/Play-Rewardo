import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, StatusBar, TouchableOpacity, TextInput,
  Modal, Image, SafeAreaView, ActivityIndicator, Alert, Platform
} from 'react-native';
import { api, storage } from './src/services/api';
import { DEFAULT_CONFIG, COLORS } from './src/config/constants';
import DashboardScreen from './src/screens/DashboardScreen';
import AdOverlay from './src/components/AdOverlay';
import Modals from './src/components/Modals';

const GameScreen = React.lazy(() => import('./src/screens/GameScreen'));
const AdminScreen = React.lazy(() => import('./src/screens/AdminScreen'));

const RENDER_API_URL = 'https://play-rewardo.onrender.com';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [screen, setScreen] = useState('dashboard');
  const [gameMode, setGameMode] = useState('BLOCKK BLAST');
  const [activeModal, setActiveModal] = useState(null);
  const [showWinnerModal, setShowWinnerModal] = useState(false);

  const [identifier, setIdentifier] = useState('');
  const [nickname, setNickname] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // 3-Field Owner Admin Login States (UPDATE2)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinLoading, setPinLoading] = useState(false);

  const [adState, setAdState] = useState({
    visible: false,
    type: 'pre_game',
    duration: 15,
    onComplete: null,
  });

  const [bannerTick, setBannerTick] = useState(0);
  const bannerTimerRef = useRef(null);

  useEffect(() => {
    const splashTimer = setTimeout(() => {
      setShowSplash(false);
    }, 1000);

    (async () => {
      try {
        const [savedUser, liveCfg] = await Promise.all([
          storage.getUser(),
          api.getConfig().catch(() => null),
        ]);
        if (liveCfg) {
          setConfig((prev) => ({ ...prev, ...liveCfg }));
          if (liveCfg.winner_popup_enabled && liveCfg.winner_proof_url) {
            setShowWinnerModal(true);
          }
        }
        if (savedUser?.id) {
          setUser(savedUser);
          api.getProfile(savedUser.id).then((fresh) => {
            if (fresh && !fresh.is_blocked) {
              setUser(fresh);
              storage.saveUser(fresh);
            } else if (fresh?.is_blocked) {
              storage.clearUser();
              setUser(null);
            }
          }).catch(() => {});
        }
      } finally {
        setAuthReady(true);
      }
    })();

    return () => clearTimeout(splashTimer);
  }, []);

  useEffect(() => {
    const refreshMs = ((config?.ad_timings?.banner_refresh_sec) || 30) * 1000;
    bannerTimerRef.current = setInterval(() => {
      setBannerTick((t) => t + 1);
    }, refreshMs);
    return () => clearInterval(bannerTimerRef.current);
  }, [config?.ad_timings?.banner_refresh_sec]);

  const refreshUserAndConfig = async () => {
    if (!user?.id) return;
    try {
      const [freshUser, freshCfg] = await Promise.all([
        api.getProfile(user.id),
        api.getConfig(),
      ]);
      if (freshUser) {
        setUser(freshUser);
        await storage.saveUser(freshUser);
      }
      if (freshCfg) setConfig((prev) => ({ ...prev, ...freshCfg }));
    } catch (_) {}
  };

  const handleLogin = async () => {
    if (!identifier.trim()) {
      Alert.alert('అవసరం', 'కొనసాగడానికి మీ మొబైల్ నంబర్ లేదా Gmail నమోదు చేయండి.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await api.login({
        identifier: identifier.trim(),
        nickname: nickname.trim() || 'Player',
        referral_code: referralCode.trim() || undefined,
      });
      if (res?.is_blocked) {
        Alert.alert('ఖాతా నిలిపివేయబడింది', 'నిబంధనల ఉల్లంఘన కారణంగా ఈ ఖాతా బ్లాక్ చేయబడింది.');
        return;
      }
      if (res?.user) {
        setUser(res.user);
        await storage.saveUser(res.user);
      }
    } catch (err) {
      Alert.alert('లాగిన్ లోపం', err.message || 'సర్వర్‌కు కనెక్ట్ కాలేకపోయాము.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await storage.clearUser();
    setUser(null);
    setActiveModal(null);
    setScreen('dashboard');
  };

  const triggerTimedAd = (type, onComplete) => {
    const timings = config?.ad_timings || DEFAULT_CONFIG.ad_timings;
    const duration =
      type === 'post_round'
        ? timings.post_round_sec || 30
        : type === 'retry'
        ? timings.retry_sec || 15
        : timings.pre_game_sec || 15;

    setAdState({
      visible: true,
      type,
      duration,
      onComplete,
    });
  };

  const handleStartGame = (selectedMode) => {
    setGameMode(selectedMode);
    triggerTimedAd('pre_game', () => {
      setAdState((prev) => ({ ...prev, visible: false }));
      setScreen('game');
    });
  };

  // 3-Field Owner Admin Verification (Admin Email + Password + 6-Digit PIN)
  const handleVerifyAdminPin = async () => {
    const cleanEmail = adminEmail.trim();
    const cleanPass = adminPassword.trim();
    const cleanPin = pinInput.trim();

    if (!cleanEmail || !cleanPass || !cleanPin) {
      Alert.alert('అవసరం', 'Admin Email, Admin Password, మరియు 6-Digit Secret PIN నమోదు చేయండి.');
      return;
    }

    setPinLoading(true);
    try {
      const response = await fetch(`${RENDER_API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password: cleanPass,
          pin: cleanPin,
          device_info: `${Platform.OS} ${Platform.Version}`,
        }),
      });
      const res = await response.json();
      const validToken = res?.admin_token || res?.token;

      if (!response.ok || !validToken) {
        throw new Error(res?.detail || 'తప్పు Admin వివరాలు లేదా Secret PIN.');
      }

      await storage.saveAdminToken(validToken);
      setAdminEmail('');
      setAdminPassword('');
      setPinInput('');
      setActiveModal(null);
      setScreen('admin');
    } catch (err) {
      Alert.alert('ప్రవేశం నిరాకరించబడింది', err.message || 'తప్పు Owner Admin వివరాలు.');
    } finally {
      setPinLoading(false);
    }
  };

  if (showSplash) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <Text style={styles.splashText}>Yash Entertainments</Text>
      </View>
    );
  }

  if (authReady && !user) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#05070D" />
        <View style={styles.authCard}>
          <View style={styles.coinBadge}>
            <Text style={styles.coinBadgeText}>M</Text>
          </View>
          <Text style={styles.authTitle}>CubeGrid: Block Puzzle</Text>
          <Text style={styles.authSub}>100% Free-to-Play • M Coins సేకరించి వోచర్లు పొందండి</Text>

          <TextInput
            style={styles.input}
            placeholder="Mobile Number లేదా Gmail"
            placeholderTextColor="#6B7280"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Player Nickname (ఐచ్ఛికం)"
            placeholderTextColor="#6B7280"
            value={nickname}
            onChangeText={setNickname}
          />
          <TextInput
            style={styles.input}
            placeholder="Referral Code (ఐచ్ఛికం)"
            placeholderTextColor="#6B7280"
            value={referralCode}
            onChangeText={setReferralCode}
            autoCapitalize="characters"
          />

          <TouchableOpacity
            style={styles.loginBtn}
            onPress={handleLogin}
            disabled={authLoading}
          >
            {authLoading ? (
              <ActivityIndicator color="#05070D" />
            ) : (
              <Text style={styles.loginBtnText}>START PLAYING FREE</Text>
            )}
          </TouchableOpacity>
          <Text style={styles.studioFooter}>By Yash Entertainments</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#05070D" />

      <View style={styles.screenArea}>
        {screen === 'dashboard' && user && (
          <DashboardScreen
            user={user}
            config={config}
            onPlayMode={handleStartGame}
            onOpenModal={setActiveModal}
            onRefresh={refreshUserAndConfig}
          />
        )}

        {screen === 'game' && user && (
          <React.Suspense fallback={<View style={styles.loader}><ActivityIndicator color="#FFD700" size="large" /></View>}>
            <GameScreen
              user={user}
              config={config}
              mode={gameMode}
              triggerTimedAd={triggerTimedAd}
              onExitToDashboard={() => {
                refreshUserAndConfig();
                setScreen('dashboard');
              }}
              onUserUpdated={(updated) => {
                setUser(updated);
                storage.saveUser(updated);
              }}
            />
          </React.Suspense>
        )}

        {screen === 'admin' && (
          <React.Suspense fallback={<View style={styles.loader}><ActivityIndicator color="#FFD700" size="large" /></View>}>
            <AdminScreen
              config={config}
              onConfigUpdated={(newCfg) => setConfig((prev) => ({ ...prev, ...newCfg }))}
              onExit={() => {
                refreshUserAndConfig();
                setScreen('dashboard');
              }}
            />
          </React.Suspense>
        )}
      </View>

      {screen !== 'admin' && (
        <View style={styles.bottomBanner} key={`banner-${bannerTick}`}>
          <View style={styles.bannerInner}>
            <View style={styles.bannerCoin}><Text style={styles.bannerCoinTxt}>M</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                CubeGrid Live Rewards • Highest eCPM Mediation Active
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                Banner ID: {config?.ad_keys?.admob_banner_id || 'ca-app-pub-test-banner'} • Refresh {config?.ad_timings?.banner_refresh_sec || 30}s
              </Text>
            </View>
            <View style={styles.bannerPill}>
              <Text style={styles.bannerPillText}>SPONSORED</Text>
            </View>
          </View>
        </View>
      )}

      <AdOverlay
        visible={adState.visible}
        type={adState.type}
        duration={adState.duration}
        config={config}
        onFinish={() => {
          const cb = adState.onComplete;
          setAdState((prev) => ({ ...prev, visible: false, onComplete: null }));
          if (cb) cb();
        }}
      />

      {user && (
        <Modals
          visibleModal={activeModal}
          onClose={() => setActiveModal(null)}
          user={user}
          config={config}
          onRefresh={refreshUserAndConfig}
          onLogout={handleLogout}
          onTriggerOwnerPin={() => setActiveModal('pin')}
        />
      )}

      <Modal visible={showWinnerModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.winnerCard}>
            <TouchableOpacity style={styles.closeX} onPress={() => setShowWinnerModal(false)}>
              <Text style={styles.closeXText}>✕</Text>
            </TouchableOpacity>
            <Text style={styles.winnerTitle}>{config?.winner_popup_title || 'Recent Voucher Winner!'}</Text>
            {config?.winner_proof_url ? (
              <Image source={{ uri: config.winner_proof_url }} style={styles.winnerProofImg} />
            ) : null}
            <Text style={styles.winnerCaption}>
              {config?.winner_popup_caption || 'Verified E-Gift Voucher delivered!'}
            </Text>
          </View>
        </View>
      </Modal>

      {/* 3-Field Owner Admin Login Modal (UPDATE2) */}
      <Modal visible={activeModal === 'pin'} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.pinCard}>
            <TouchableOpacity style={styles.closeX} onPress={() => setActiveModal(null)}>
              <Text style={styles.closeXText}>✕</Text>
            </TouchableOpacity>
            <Text style={styles.pinTitle}>Owner Admin Access</Text>
            <Text style={styles.pinSub}>Admin Email, Password & 6-Digit Secret PIN నమోదు చేయండి</Text>

            <TextInput
              style={styles.input}
              placeholder="Admin Email"
              placeholderTextColor="#6B7280"
              autoCapitalize="none"
              keyboardType="email-address"
              value={adminEmail}
              onChangeText={setAdminEmail}
            />

            <TextInput
              style={styles.input}
              placeholder="Admin Password"
              placeholderTextColor="#6B7280"
              secureTextEntry
              value={adminPassword}
              onChangeText={setAdminPassword}
            />

            <TextInput
              style={styles.pinInput}
              placeholder="••••••"
              placeholderTextColor="#6B7280"
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
              value={pinInput}
              onChangeText={setPinInput}
            />

            <TouchableOpacity style={styles.loginBtn} onPress={handleVerifyAdminPin} disabled={pinLoading}>
              {pinLoading ? <ActivityIndicator color="#05070D" /> : <Text style={styles.loginBtnText}>UNLOCK ADMIN PANEL</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg || '#05070D' },
  screenArea: { flex: 1 },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#05070D' },
  splashContainer: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  authContainer: {
    flex: 1,
    backgroundColor: '#05070D',
    justifyContent: 'center',
    padding: 20,
  },
  authCard: {
    backgroundColor: '#0F1626',
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
  },
  coinBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#B45309',
  },
  coinBadgeText: { fontSize: 28, fontWeight: '900', color: '#451A03' },
  authTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginBottom: 4 },
  authSub: { fontSize: 12, color: '#94A3B8', textAlign: 'center', marginBottom: 18 },
  input: {
    width: '100%',
    backgroundColor: '#070B14',
    borderWidth: 1,
    borderColor: '#263248',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 10,
  },
  loginBtn: {
    width: '100%',
    backgroundColor: '#FFD700',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  loginBtnText: { color: '#05070D', fontWeight: '900', fontSize: 14, letterSpacing: 0.6 },
  studioFooter: { color: '#64748B', fontSize: 11, marginTop: 14, fontWeight: '600' },
  bottomBanner: {
    height: 50,
    backgroundColor: '#0B1120',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  bannerInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerCoin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerCoinTxt: { fontWeight: '900', fontSize: 13, color: '#451A03' },
  bannerTitle: { color: '#F8FAFC', fontSize: 11, fontWeight: '700' },
  bannerSub: { color: '#64748B', fontSize: 9 },
  bannerPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  bannerPillText: { color: '#94A3B8', fontSize: 8, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  winnerCard: {
    width: '86%',
    backgroundColor: '#0F1626',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  winnerTitle: { color: '#FFD700', fontSize: 17, fontWeight: '800', marginBottom: 12 },
  winnerProofImg: { width: 114, height: 114, borderRadius: 10, marginBottom: 12, backgroundColor: '#1E293B' },
  winnerCaption: { color: '#E2E8F0', fontSize: 13, textAlign: 'center' },
  pinCard: {
    width: '88%',
    backgroundColor: '#0F1626',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  pinTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 4 },
  pinSub: { color: '#94A3B8', fontSize: 11, textAlign: 'center', marginBottom: 14 },
  pinInput: {
    width: '100%',
    backgroundColor: '#05070D',
    borderWidth: 1,
    borderColor: '#FFD700',
    borderRadius: 12,
    paddingVertical: 12,
    color: '#FFD700',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 6,
    marginBottom: 12,
  },
  closeX: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  closeXText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
});



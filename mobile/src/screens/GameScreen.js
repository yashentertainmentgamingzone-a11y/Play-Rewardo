import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
  Modal,
  Vibration,
} from 'react-native';
import { api } from '../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_SIZE = 8;
const BOARD_PADDING = 14;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - BOARD_PADDING * 2 - 20) / GRID_SIZE);

const BLOCK_3D_STYLES = [
  { main: '#00E5FF', top: '#84FFFF', side: '#00B8D4', bottom: '#006064', gloss: '#E0F7FA' },
  { main: '#FF2A85', top: '#FF80AB', side: '#C51162', bottom: '#880E4F', gloss: '#FCE4EC' },
  { main: '#FFD600', top: '#FFFF8D', side: '#FBC02D', bottom: '#F57F17', gloss: '#FFFDE7' },
  { main: '#00E676', top: '#B9F6CA', side: '#00C853', bottom: '#1B5E20', gloss: '#E8F5E9' },
  { main: '#AA00FF', top: '#EA80FC', side: '#7B1FA2', bottom: '#4A148C', gloss: '#F3E5F5' },
  { main: '#FF6D00', top: '#FFD180', side: '#E65100', bottom: '#BF360C', gloss: '#FFF3E0' },
];

const CRYSTAL_3D_STYLES = [
  { main: '#FF1744', top: '#FF8A80', side: '#D50000', bottom: '#7F0000', core: '#FF80AB' },
  { main: '#2979FF', top: '#82B1FF', side: '#2962FF', bottom: '#0D47A1', core: '#80D8FF' },
  { main: '#00E676', top: '#B9F6CA', side: '#00C853', bottom: '#1B5E20', core: '#A7FFEB' },
  { main: '#FFD600', top: '#FFFF8D', side: '#FBC02D', bottom: '#F57F17', core: '#FFF9C4' },
  { main: '#D500F9', top: '#EA80FC', side: '#AA00FF', bottom: '#4A148C', core: '#F3E5F5' },
  { main: '#00E5FF', top: '#84FFFF', side: '#00B8D4', bottom: '#006064', core: '#E0F7FA' },
];

const SHAPES = [
  [[1]],
  [[1, 1]],
  [[1], [1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 1], [1, 1]],
  [[1, 0], [1, 0], [1, 1]],
  [[1, 1, 1], [0, 1, 0]],
  [[1, 1, 1, 1]],
];

const DEFAULT_TIERS = [
  { id: 'v1', title: 'E-Gift Voucher 1', rupee_value: 10, target_coins: 1000 },
  { id: 'v2', title: 'E-Gift Voucher 2', rupee_value: 100, target_coins: 10000 },
  { id: 'v3', title: 'E-Gift Voucher 3', rupee_value: 500, target_coins: 50000 },
  { id: 'v4', title: 'E-Gift Voucher 4', rupee_value: 1500, target_coins: 150000 },
  { id: 'v5', title: 'E-Gift Voucher 5', rupee_value: 5000, target_coins: 500000 },
  { id: 'v6', title: 'E-Gift Voucher 6', rupee_value: 10000, target_coins: 1000000 },
];

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function createCrystalGrid() {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => Math.floor(Math.random() * 6) + 1)
  );
}

function randomTray() {
  return [0, 1, 2].map((idx) => ({
    id: `${Date.now()}_${idx}_${Math.random()}`,
    matrix: SHAPES[Math.floor(Math.random() * SHAPES.length)],
    colorIdx: Math.floor(Math.random() * BLOCK_3D_STYLES.length) + 1,
    used: false,
  }));
}

const Realistic3DCell = React.memo(({ val, isCrystal, isSelected, size }) => {
  if (!val) {
    return <View style={[styles.emptyCell, { width: size, height: size }]} />;
  }

  if (isCrystal) {
    const gem = CRYSTAL_3D_STYLES[(val - 1) % CRYSTAL_3D_STYLES.length];
    return (
      <View
        style={[
          styles.crystalOuter,
          {
            width: size - 2,
            height: size - 2,
            backgroundColor: gem.main,
            borderTopColor: gem.top,
            borderLeftColor: gem.top,
            borderRightColor: gem.side,
            borderBottomColor: gem.bottom,
            transform: [{ scale: isSelected ? 1.12 : 1 }],
          },
          isSelected && styles.selectedGlow,
        ]}
      >
        <View
          style={[
            styles.crystalFacet,
            {
              backgroundColor: gem.core,
              borderTopColor: gem.top,
              borderBottomColor: gem.bottom,
            },
          ]}
        />
        <View style={styles.crystalSparkle} />
      </View>
    );
  }

  const cube = BLOCK_3D_STYLES[(val - 1) % BLOCK_3D_STYLES.length];
  return (
    <View
      style={[
        styles.cubeOuter,
        {
          width: size - 2,
          height: size - 2,
          backgroundColor: cube.main,
          borderTopColor: cube.top,
          borderLeftColor: cube.top,
          borderRightColor: cube.side,
          borderBottomColor: cube.bottom,
        },
      ]}
    >
      <View style={[styles.cubeSpecular, { backgroundColor: cube.gloss }]} />
      <View style={[styles.cubeInnerBevel, { borderColor: cube.top }]} />
    </View>
  );
});

export default function GameScreen({
  user,
  config,
  mode = 'BLOCKK BLAST',
  triggerTimedAd,
  onExitToDashboard,
  onUserUpdated,
}) {
  const isCrystalMode = mode === 'COLOUR CRUSH';
  const coinsPerLine = Number(config?.config?.coins_per_line ?? config?.coins_per_line ?? 10);

  const [grid, setGrid] = useState(() =>
    isCrystalMode ? createCrystalGrid() : createEmptyGrid()
  );
  const [tray, setTray] = useState(() => randomTray());
  const [selectedPiece, setSelectedPiece] = useState(0);
  const [selectedCell, setSelectedCell] = useState(null);

  const [timeLeft, setTimeLeft] = useState(90);
  const [paused, setPaused] = useState(false);
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [sessionCoins, setSessionCoins] = useState(0);
  const [combo, setCombo] = useState(0);
  const [floatingBanner, setFloatingBanner] = useState(null);
  const [roundOverModal, setRoundOverModal] = useState(false);
  const [roundResult, setRoundResult] = useState({
    score: 0,
    earnedCoins: 0,
    lines: 0,
    level: 1,
  });

  const shakeAnim = useRef(new Animated.Value(0)).current;
  const bannerAnim = useRef(new Animated.Value(0)).current;
  const avatarSlideAnim = useRef(new Animated.Value(0)).current;
  const revealAvatarAnim = useRef(new Animated.Value(0)).current;

  const shatterPool = useRef(
    Array.from({ length: 18 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 18;
      return {
        dx: Math.cos(angle) * (50 + (i % 3) * 28),
        dy: Math.sin(angle) * (50 + (i % 3) * 28),
        anim: new Animated.Value(0),
        color: ['#FFD600', '#00E5FF', '#FF1744', '#00E676', '#D500F9'][i % 5],
      };
    })
  ).current;

  const statsRef = useRef({
    score: 0,
    coins: 0,
    lines: 0,
    combo: 0,
    moves: 0,
    level: 1,
    finished: false,
  });

  const levelTargetScore = level * 300;
  const baseCoins = Number(user?.m_coins ?? user?.coins ?? 0);
  const liveTotalCoins = baseCoins + sessionCoins;

  const rawTiers =
    Array.isArray(config?.tiers) && config.tiers.length > 0
      ? config.tiers
      : DEFAULT_TIERS;

  const tiers = rawTiers.slice(0, 6).map((t, i) => ({
    id: t.id || `v${i + 1}`,
    title: t.title || t.tier || `E-Gift Voucher ${i + 1}`,
    rupees: Number(t.rupee_value ?? t.amount ?? DEFAULT_TIERS[i]?.rupee_value ?? 100),
    targetCoins: Number(t.target_coins || DEFAULT_TIERS[i]?.target_coins || 10000),
  }));

  const activeTier =
    tiers.find((t) => liveTotalCoins < t.targetCoins) || tiers[tiers.length - 1];
  const prevTierIdx = tiers.findIndex((t) => t.id === activeTier.id) - 1;
  const floorCoins = prevTierIdx >= 0 ? tiers[prevTierIdx].targetCoins : 0;
  const trackRatio = Math.min(
    1,
    Math.max(0, (liveTotalCoins - floorCoins) / Math.max(activeTier.targetCoins - floorCoins, 1))
  );

  useEffect(() => {
    Animated.timing(avatarSlideAnim, {
      toValue: trackRatio,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [trackRatio, avatarSlideAnim]);

  const triggerJuice = (title, bonusSec = 0) => {
    setFloatingBanner({ id: Date.now(), title, bonusSec });

    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 7, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -7, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 4, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();

    bannerAnim.setValue(0);
    Animated.sequence([
      Animated.spring(bannerAnim, { toValue: 1, friction: 5, tension: 110, useNativeDriver: true }),
      Animated.timing(bannerAnim, { toValue: 2, duration: 450, useNativeDriver: true }),
    ]).start();

    shatterPool.forEach((p) => p.anim.setValue(0));
    Animated.parallel(
      shatterPool.map((p) =>
        Animated.timing(p.anim, {
          toValue: 1,
          duration: 440,
          useNativeDriver: true,
        })
      )
    ).start();
  };

  const finishRound = useCallback(async () => {
    if (statsRef.current.finished) return;
    statsRef.current.finished = true;

    const finalScore = statsRef.current.score;
    const finalCoins = statsRef.current.coins;
    const finalLines = statsRef.current.lines;
    const finalLevel = statsRef.current.level;

    try {
      if (api?.submitRound && (user?.uid || user?.id)) {
        const res = await api.submitRound({
          uid: user.uid || user.id,
          game_mode: mode,
          lines_cleared: finalLines,
          combo_count: statsRef.current.combo,
          level_reached: finalLevel,
          moves_used: Math.max(1, statsRef.current.moves),
          duration_sec: 90,
        });
        if (res && onUserUpdated) {
          onUserUpdated({
            ...user,
            m_coins: res.total_m_coins ?? baseCoins + (res.earned_coins ?? finalCoins),
          });
        }
      } else if (onUserUpdated) {
        onUserUpdated({ ...user, m_coins: baseCoins + finalCoins });
      }
    } catch (_) {
      if (onUserUpdated) {
        onUserUpdated({ ...user, m_coins: baseCoins + finalCoins });
      }
    }

    const revealFlow = () => {
      setRoundResult({
        score: finalScore,
        earnedCoins: finalCoins,
        lines: finalLines,
        level: finalLevel,
      });
      setRoundOverModal(true);
      revealAvatarAnim.setValue(0);
      Animated.timing(revealAvatarAnim, {
        toValue: trackRatio,
        duration: 900,
        useNativeDriver: false,
      }).start();
    };

    if (triggerTimedAd) {
      triggerTimedAd('post_round', revealFlow);
    } else {
      revealFlow();
    }
  }, [user, mode, baseCoins, onUserUpdated, triggerTimedAd, trackRatio, revealAvatarAnim]);

  useEffect(() => {
    if (paused || roundOverModal) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finishRound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [paused, roundOverModal, finishRound]);

  const applyScoreAndLevel = (gainedPts, clearedCount, newStreak) => {
    statsRef.current.score += gainedPts;
    statsRef.current.lines += clearedCount;
    statsRef.current.combo = newStreak;

    const gainedCoins = clearedCount * coinsPerLine * Math.max(1, newStreak);
    statsRef.current.coins += gainedCoins;

    const bonusSec = clearedCount >= 2 ? 3 : newStreak >= 2 ? 2 : 0;
    if (bonusSec > 0) {
      setTimeLeft((t) => Math.min(120, t + bonusSec));
    }

    if (statsRef.current.score >= statsRef.current.level * 300) {
      statsRef.current.level += 1;
      setLevel(statsRef.current.level);
      setTimeLeft((t) => Math.min(120, t + 3));
      triggerJuice(`LEVEL ${statsRef.current.level} UNLOCKED!`, 3);
    } else if (clearedCount > 0) {
      triggerJuice(
        clearedCount >= 2
          ? `ULTRA ${clearedCount}X BLAST!`
          : `COMBO x${Math.max(1, newStreak)}!`,
        bonusSec
      );
    }

    setScore(statsRef.current.score);
    setSessionCoins(statsRef.current.coins);
    setCombo(newStreak);
  };

  const canPlaceShape = (board, shape, r0, c0) => {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[0].length; c++) {
        if (shape[r][c]) {
          const nr = r0 + r;
          const nc = c0 + c;
          if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE || board[nr][nc] !== 0) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const handleBlockkCellPress = (rIdx, cIdx) => {
    if (paused || timeLeft <= 0) return;
    const piece = tray[selectedPiece];
    if (!piece || piece.used) return;

    if (!canPlaceShape(grid, piece.matrix, rIdx, cIdx)) {
      Vibration.vibrate(25);
      return;
    }

    statsRef.current.moves += 1;
    const next = grid.map((row) => [...row]);
    let blocksPlaced = 0;

    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[0].length; c++) {
        if (piece.matrix[r][c]) {
          next[rIdx + r][cIdx + c] = piece.colorIdx;
          blocksPlaced += 1;
        }
      }
    }

    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (next[r].every((v) => v !== 0)) fullRows.push(r);
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      if (next.every((row) => row[c] !== 0)) fullCols.push(c);
    }

    fullRows.forEach((r) => {
      for (let c = 0; c < GRID_SIZE; c++) next[r][c] = 0;
    });
    fullCols.forEach((c) => {
      for (let r = 0; r < GRID_SIZE; r++) next[r][c] = 0;
    });

    const cleared = fullRows.length + fullCols.length;
    if (cleared > 0) {
      const nextStreak = statsRef.current.combo + 1;
      Vibration.vibrate(cleared >= 2 ? [0, 35, 30, 60] : 40);
      applyScoreAndLevel(blocksPlaced * 10 + cleared * 100 * nextStreak, cleared, nextStreak);
    } else {
      Vibration.vibrate(12);
      statsRef.current.combo = 0;
      statsRef.current.score += blocksPlaced * 10;
      setCombo(0);
      setScore(statsRef.current.score);
      if (statsRef.current.score >= statsRef.current.level * 300) {
        statsRef.current.level += 1;
        setLevel(statsRef.current.level);
        setTimeLeft((t) => Math.min(120, t + 3));
        triggerJuice(`LEVEL ${statsRef.current.level} UNLOCKED!`, 3);
      }
    }

    setGrid(next);

    const updatedTray = tray.map((item, idx) =>
      idx === selectedPiece ? { ...item, used: true } : item
    );
    if (updatedTray.every((p) => p.used)) {
      setTray(randomTray());
      setSelectedPiece(0);
    } else {
      setTray(updatedTray);
      const nextIdx = updatedTray.findIndex((p) => !p.used);
      if (nextIdx !== -1) setSelectedPiece(nextIdx);
    }
  };

  const findCrystalMatches = (board) => {
    const matched = new Set();
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE - 2; c++) {
        const v = board[r][c];
        if (v && board[r][c + 1] === v && board[r][c + 2] === v) {
          matched.add(`${r},${c}`);
          matched.add(`${r},${c + 1}`);
          matched.add(`${r},${c + 2}`);
        }
      }
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      for (let r = 0; r < GRID_SIZE - 2; r++) {
        const v = board[r][c];
        if (v && board[r + 1][c] === v && board[r + 2][c] === v) {
          matched.add(`${r},${c}`);
          matched.add(`${r + 1},${c}`);
          matched.add(`${r + 2},${c}`);
        }
      }
    }
    return matched;
  };

  const handleCrystalPress = (r, c) => {
    if (paused || timeLeft <= 0) return;

    if (!selectedCell) {
      setSelectedCell({ r, c });
      Vibration.vibrate(10);
      return;
    }

    const isAdj = Math.abs(selectedCell.r - r) + Math.abs(selectedCell.c - c) === 1;
    if (!isAdj) {
      setSelectedCell({ r, c });
      Vibration.vibrate(10);
      return;
    }

    statsRef.current.moves += 1;
    const board = grid.map((row) => [...row]);
    const tmp = board[selectedCell.r][selectedCell.c];
    board[selectedCell.r][selectedCell.c] = board[r][c];
    board[r][c] = tmp;

    let cascadeWaves = 0;
    let totalGems = 0;

    while (true) {
      const matches = findCrystalMatches(board);
      if (matches.size === 0) break;

      cascadeWaves += 1;
      totalGems += matches.size;

      matches.forEach((key) => {
        const [mr, mc] = key.split(',').map(Number);
        board[mr][mc] = 0;
      });

      for (let col = 0; col < GRID_SIZE; col++) {
        const colGems = [];
        for (let row = GRID_SIZE - 1; row >= 0; row--) {
          if (board[row][col] !== 0) colGems.push(board[row][col]);
        }
        while (colGems.length < GRID_SIZE) {
          colGems.push(Math.floor(Math.random() * 6) + 1);
        }
        for (let row = GRID_SIZE - 1; row >= 0; row--) {
          board[row][col] = colGems[GRID_SIZE - 1 - row];
        }
      }
    }

    if (cascadeWaves > 0) {
      Vibration.vibrate(cascadeWaves >= 2 ? [0, 35, 30, 60] : 35);
      setGrid(board);
      applyScoreAndLevel(totalGems * 30 * cascadeWaves, cascadeWaves, cascadeWaves);
    } else {
      Vibration.vibrate(25);
    }

    setSelectedCell(null);
  };

  const handleRetrySameGame = () => {
    setRoundOverModal(false);
    const startFresh = () => {
      statsRef.current = {
        score: 0,
        coins: 0,
        lines: 0,
        combo: 0,
        moves: 0,
        level: 1,
        finished: false,
      };
      setScore(0);
      setSessionCoins(0);
      setLevel(1);
      setCombo(0);
      setTimeLeft(90);
      setGrid(isCrystalMode ? createCrystalGrid() : createEmptyGrid());
      setTray(randomTray());
      setSelectedCell(null);
    };

    if (triggerTimedAd) {
      triggerTimedAd('retry', startFresh);
    } else {
      startFresh();
    }
  };

  const avatarLeft = avatarSlideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '88%'],
  });
  const avatarFill = avatarSlideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['4%', '100%'],
  });

  const revealAvatarLeft = revealAvatarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '88%'],
  });
  const revealAvatarFill = revealAvatarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['4%', '100%'],
  });

  const bannerTranslateY = bannerAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [25, -8, -45],
  });
  const bannerScale = bannerAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0.5, 1.15, 0.85],
  });
  const bannerOpacity = bannerAnim.interpolate({
    inputRange: [0, 0.2, 1.5, 2],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <View style={styles.container}>
      <View style={styles.topHud}>
        <TouchableOpacity style={styles.hudBtn} onPress={() => setPaused((p) => !p)}>
          <Text style={styles.hudBtnText}>{paused ? '▶' : '⏸'}</Text>
        </TouchableOpacity>

        <View style={[styles.timerPill, timeLeft <= 15 && styles.timerDanger]}>
          <Text style={[styles.timerText, timeLeft <= 15 && { color: '#FF4D4F' }]}>
            {timeLeft}s
          </Text>
        </View>

        <View style={styles.coinHud}>
          <View style={styles.mDot}>
            <Text style={styles.mDotTxt}>M</Text>
          </View>
          <Text style={styles.coinHudVal}>+{sessionCoins}</Text>
        </View>

        <TouchableOpacity
          style={[styles.hudBtn, { borderColor: '#FF4D4F' }]}
          onPress={onExitToDashboard}
        >
          <Text style={[styles.hudBtnText, { color: '#FF4D4F' }]}>✕</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.trackBox}>
        <View style={styles.trackMeta}>
          <Text style={styles.startTxt}>START</Text>
          <Text style={styles.targetTxt}>
            {activeTier.title} (₹{activeTier.rupees.toLocaleString('en-IN')})
          </Text>
        </View>
        <View style={styles.trackRail}>
          <Animated.View style={[styles.trackFill, { width: avatarFill }]} />
          <Animated.View style={[styles.avatarSphere, { left: avatarLeft }]}>
            <Text style={styles.avatarLetter}>M</Text>
          </Animated.View>
        </View>
      </View>

      <View style={styles.levelBar}>
        <Text style={styles.modeLabel}>{mode}</Text>
        <Text style={styles.levelLabel}>
          LVL {level} • {score}/{levelTargetScore} PTS
        </Text>
      </View>

      <Animated.View style={[styles.boardCard, { transform: [{ translateX: shakeAnim }] }]}>
        {grid.map((row, rIdx) => (
          <View key={rIdx} style={styles.boardRow}>
            {row.map((val, cIdx) => {
              const isSel =
                isCrystalMode && selectedCell?.r === rIdx && selectedCell?.c === cIdx;
              return (
                <TouchableOpacity
                  key={cIdx}
                  activeOpacity={0.85}
                  onPress={() =>
                    isCrystalMode
                      ? handleCrystalPress(rIdx, cIdx)
                      : handleBlockkCellPress(rIdx, cIdx)
                  }
                >
                  <Realistic3DCell
                    val={val}
                    isCrystal={isCrystalMode}
                    isSelected={isSel}
                    size={CELL_SIZE}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </Animated.View>

      {!isCrystalMode ? (
        <View style={styles.trayContainer}>
          {tray.map((piece, idx) => {
            const active = idx === selectedPiece && !piece.used;
            return (
              <TouchableOpacity
                key={piece.id}
                disabled={piece.used}
                onPress={() => setSelectedPiece(idx)}
                style={[
                  styles.trayCard,
                  active && styles.trayCardActive,
                  piece.used && { opacity: 0.2 },
                ]}
              >
                {piece.matrix.map((mRow, mr) => (
                  <View key={mr} style={{ flexDirection: 'row' }}>
                    {mRow.map((cell, mc) => (
                      <View key={mc} style={{ width: 17, height: 17 }}>
                        {cell ? (
                          <Realistic3DCell val={piece.colorIdx} isCrystal={false} size={17} />
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <Text style={styles.crystalHint}>
          Tap adjacent 3D crystals to trigger chain cascades & time bonuses!
        </Text>
      )}

      <View pointerEvents="none" style={styles.shatterOverlay}>
        {shatterPool.map((p, idx) => {
          const tx = p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] });
          const ty = p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] });
          const op = p.anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.85, 0] });
          return (
            <Animated.View
              key={idx}
              style={[
                styles.shardPiece,
                {
                  backgroundColor: p.color,
                  opacity: op,
                  transform: [{ translateX: tx }, { translateY: ty }, { rotate: `${idx * 24}deg` }],
                },
              ]}
            />
          );
        })}
      </View>

      {floatingBanner && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.comboPopup,
            {
              opacity: bannerOpacity,
              transform: [{ translateY: bannerTranslateY }, { scale: bannerScale }],
            },
          ]}
        >
          <Text style={styles.comboMainTxt}>{floatingBanner.title}</Text>
          {floatingBanner.bonusSec > 0 && (
            <Text style={styles.comboTimeTxt}>+{floatingBanner.bonusSec}s TIME BONUS!</Text>
          )}
        </Animated.View>
      )}

      <Modal visible={roundOverModal} transparent animationType="slide">
        <View style={styles.revealBackdrop}>
          <View style={styles.revealCard}>
            <TouchableOpacity
              style={styles.revealClose}
              onPress={() => {
                setRoundOverModal(false);
                if (onExitToDashboard) onExitToDashboard();
              }}
            >
              <Text style={styles.revealCloseTxt}>✕</Text>
            </TouchableOpacity>

            <Text style={styles.revealTitle}>ROUND COMPLETE!</Text>
            <Text style={styles.revealSub}>{mode}</Text>

            <View style={styles.revealStats}>
              <View style={styles.revealStatBox}>
                <Text style={styles.revealStatLbl}>SCORE</Text>
                <Text style={styles.revealStatVal}>{roundResult.score}</Text>
              </View>
              <View style={styles.revealStatBox}>
                <Text style={styles.revealStatLbl}>M COINS WON</Text>
                <Text style={[styles.revealStatVal, { color: '#FFD700' }]}>
                  +{roundResult.earnedCoins}
                </Text>
              </View>
            </View>

            <View style={[styles.trackBox, { width: '100%', marginVertical: 14 }]}>
              <View style={styles.trackMeta}>
                <Text style={styles.startTxt}>START</Text>
                <Text style={styles.targetTxt}>
                  {activeTier.title} (₹{activeTier.rupees.toLocaleString('en-IN')})
                </Text>
              </View>
              <View style={styles.trackRail}>
                <Animated.View style={[styles.trackFill, { width: revealAvatarFill }]} />
                <Animated.View style={[styles.avatarSphere, { left: revealAvatarLeft }]}>
                  <Text style={styles.avatarLetter}>M</Text>
                </Animated.View>
              </View>
            </View>

            <TouchableOpacity style={styles.retryBtn} onPress={handleRetrySameGame}>
              <Text style={styles.retryBtnTxt}>Try Again and Win More Coins</Text>
            </TouchableOpacity>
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
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  topHud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  hudBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#111726',
    borderWidth: 1,
    borderColor: '#263248',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudBtnText: { color: '#FFF', fontSize: 13, fontWeight: '900' },
  timerPill: {
    backgroundColor: '#111726',
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#00E5FF',
  },
  timerDanger: { borderColor: '#FF4D4F' },
  timerText: { color: '#00E5FF', fontSize: 15, fontWeight: '900' },
  coinHud: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141A29',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  mDot: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  mDotTxt: { color: '#05070D', fontSize: 11, fontWeight: '900' },
  coinHudVal: { color: '#FFD700', fontSize: 13, fontWeight: '900' },
  trackBox: {
    marginHorizontal: 14,
    backgroundColor: '#0E1422',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#222F4A',
  },
  trackMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  startTxt: { color: '#64748B', fontSize: 9, fontWeight: '800' },
  targetTxt: { color: '#FFD700', fontSize: 10, fontWeight: '800' },
  trackRail: {
    height: 16,
    backgroundColor: '#1A233A',
    borderRadius: 8,
    justifyContent: 'center',
    position: 'relative',
  },
  trackFill: {
    height: '100%',
    backgroundColor: '#00E676',
    borderRadius: 8,
  },
  avatarSphere: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFD700',
    borderWidth: 2,
    borderColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  avatarLetter: { color: '#05070D', fontSize: 12, fontWeight: '900' },
  levelBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  modeLabel: { color: '#FFF', fontSize: 13, fontWeight: '900', letterSpacing: 0.8 },
  levelLabel: { color: '#00E676', fontSize: 12, fontWeight: '800' },
  boardCard: {
    alignSelf: 'center',
    backgroundColor: '#0D121F',
    padding: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#263450',
  },
  boardRow: { flexDirection: 'row' },
  emptyCell: {
    backgroundColor: '#141B2B',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#1E273D',
    margin: 1,
  },
  cubeOuter: {
    borderRadius: 7,
    borderTopWidth: 4,
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomWidth: 5,
    margin: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  cubeSpecular: {
    position: 'absolute',
    top: 2,
    left: 3,
    right: 3,
    height: '28%',
    borderRadius: 4,
    opacity: 0.45,
  },
  cubeInnerBevel: {
    width: '70%',
    height: '70%',
    borderRadius: 4,
    borderWidth: 1,
    opacity: 0.55,
  },
  crystalOuter: {
    borderRadius: 10,
    borderTopWidth: 3.5,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderBottomWidth: 4.5,
    margin: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  selectedGlow: {
    borderColor: '#FFFFFF',
    borderWidth: 2,
  },
  crystalFacet: {
    width: '56%',
    height: '56%',
    borderRadius: 4,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  crystalSparkle: {
    position: 'absolute',
    top: 4,
    left: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    opacity: 0.85,
  },
  trayContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    height: 76,
    alignItems: 'center',
  },
  trayCard: {
    width: 92,
    height: 70,
    backgroundColor: '#101624',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#232F46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trayCardActive: {
    borderColor: '#FFD700',
    backgroundColor: '#192238',
    transform: [{ scale: 1.05 }],
  },
  crystalHint: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '600',
    paddingVertical: 10,
  },
  shatterOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  shardPiece: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  comboPopup: {
    position: 'absolute',
    top: '40%',
    alignSelf: 'center',
    backgroundColor: 'rgba(10, 14, 24, 0.92)',
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFD700',
    alignItems: 'center',
    zIndex: 60,
  },
  comboMainTxt: { color: '#FFD700', fontSize: 19, fontWeight: '900', letterSpacing: 1 },
  comboTimeTxt: { color: '#00E676', fontSize: 12, fontWeight: '800', marginTop: 2 },
  revealBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  revealCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#0F1626',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  revealClose: { position: 'absolute', top: 12, right: 14, padding: 6 },
  revealCloseTxt: { color: '#94A3B8', fontSize: 18, fontWeight: '800' },
  revealTitle: { color: '#FFD700', fontSize: 20, fontWeight: '900', letterSpacing: 1 },
  revealSub: { color: '#94A3B8', fontSize: 12, fontWeight: '700', marginTop: 2 },
  revealStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 14,
  },
  revealStatBox: {
    backgroundColor: '#162038',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  revealStatLbl: { color: '#94A3B8', fontSize: 10, fontWeight: '800' },
  revealStatVal: { color: '#FFF', fontSize: 20, fontWeight: '900', marginTop: 2 },
  retryBtn: {
    width: '100%',
    backgroundColor: '#00E676',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  retryBtnTxt: { color: '#05070D', fontSize: 14, fontWeight: '900' },
});



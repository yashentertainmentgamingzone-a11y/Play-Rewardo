import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, Alert
} from 'react-native';
import { api } from '../services/api';
import { DEFAULT_VOUCHERS, calculateRequiredCoins } from '../config/constants';

const GRID_SIZE = 8;

const BLOCK_COLORS = ['#38BDF8', '#FACC15', '#F43F5E', '#4ADE80', '#A855F7'];
const GEM_COLORS = ['#E879F9', '#22D3EE', '#FB923C', '#A3E635', '#F43F5E', '#FACC15'];

const SHAPES = [
  { id: 'single', cells: [[0, 0]], colorIdx: 0 },
  { id: 'h2', cells: [[0, 0], [0, 1]], colorIdx: 1 },
  { id: 'v2', cells: [[0, 0], [1, 0]], colorIdx: 2 },
  { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], colorIdx: 3 },
  { id: 'sq', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], colorIdx: 4 },
  { id: 'l3', cells: [[0, 0], [1, 0], [1, 1]], colorIdx: 0 },
];

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function createJewelGrid() {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => Math.floor(Math.random() * GEM_COLORS.length))
  );
}

function randomTray() {
  return [0, 1, 2].map((slot) => {
    const base = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return { ...base, uid: `${Date.now()}-${slot}-${Math.random()}`, used: false };
  });
}

export default function GameScreen({
  user,
  config,
  mode,
  triggerTimedAd,
  onExitToDashboard,
  onUserUpdated,
}) {
  const isBlockMode = mode === 'BLOCKK BLAST';
  const coinsPerLine = Number(config?.coins_per_line || 10);

  // Strict Score-Gated Level System (UPDATE6 & UPDATE7)
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [sessionCoins, setSessionCoins] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [roundOver, setRoundOver] = useState(false);

  // BLOCKK BLAST State
  const [blockGrid, setBlockGrid] = useState(createEmptyGrid);
  const [tray, setTray] = useState(randomTray);
  const [selectedPieceIdx, setSelectedPieceIdx] = useState(0);

  // COLOUR CRUSH State
  const [jewelGrid, setJewelGrid] = useState(createJewelGrid);
  const [selectedCell, setSelectedCell] = useState(null);

  const levelTargetPoints = level * 300;
  const liveTotalCoins = Number(user?.m_coins || 0) + sessionCoins;

  const vouchers = config?.vouchers?.length ? config.vouchers : DEFAULT_VOUCHERS;
  const ecpm = config?.live_ecpm || 100;

  // Live Top Avatar Progress Bar synced across gameplay (UPDATE7)
  const { activeVoucher, activeIndex, progressPct } = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < vouchers.length; i++) {
      const req = calculateRequiredCoins(vouchers[i].amount, ecpm);
      if (liveTotalCoins < req) {
        idx = i;
        break;
      }
      if (i === vouchers.length - 1) idx = i;
    }
    const target = vouchers[idx];
    const reqCoins = Math.max(1, calculateRequiredCoins(target.amount, ecpm));
    const pct = Math.min(100, Math.floor((liveTotalCoins / reqCoins) * 100));
    return { activeVoucher: target, activeIndex: idx, progressPct: pct };
  }, [vouchers, ecpm, liveTotalCoins]);

  useEffect(() => {
    if (paused || roundOver) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [paused, roundOver]);

  // Strict Score-Gated Level-Up check (UPDATE6 & UPDATE7)
  useEffect(() => {
    if (score >= levelTargetPoints) {
      setLevel((lv) => lv + 1);
    }
  }, [score, levelTargetPoints]);

  const formatTime = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // ================= BLOCKK BLAST LOGIC =================
  const canPlacePiece = (grid, piece, r, c) => {
    if (!piece || piece.used) return false;
    for (const [dr, dc] of piece.cells) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return false;
      if (grid[nr][nc] !== null) return false;
    }
    return true;
  };

  const hasAnyValidMove = (grid, currentTray) => {
    for (const piece of currentTray) {
      if (piece.used) continue;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (canPlacePiece(grid, piece, r, c)) return true;
        }
      }
    }
    return false;
  };

  const handlePlaceBlock = (r, c) => {
    if (paused || roundOver) return;
    const piece = tray[selectedPieceIdx];
    if (!canPlacePiece(blockGrid, piece, r, c)) return;

    const nextGrid = blockGrid.map((row) => [...row]);
    for (const [dr, dc] of piece.cells) {
      nextGrid[r + dr][c + dc] = BLOCK_COLORS[piece.colorIdx];
    }

    // Check full rows & columns for line shatter
    const fullRows = [];
    const fullCols = [];
    for (let i = 0; i < GRID_SIZE; i++) {
      if (nextGrid[i].every((cell) => cell !== null)) fullRows.push(i);
      let colFull = true;
      for (let j = 0; j < GRID_SIZE; j++) {
        if (nextGrid[j][i] === null) colFull = false;
      }
      if (colFull) fullCols.push(i);
    }

    fullRows.forEach((rowIdx) => {
      for (let colIdx = 0; colIdx < GRID_SIZE; colIdx++) nextGrid[rowIdx][colIdx] = null;
    });
    fullCols.forEach((colIdx) => {
      for (let rowIdx = 0; rowIdx < GRID_SIZE; rowIdx++) nextGrid[rowIdx][colIdx] = null;
    });

    const linesCleared = fullRows.length + fullCols.length;
    const pointsGained = piece.cells.length * 10 + linesCleared * 100;
    const coinsGained = linesCleared * coinsPerLine;

    setScore((s) => s + pointsGained);
    if (coinsGained > 0) setSessionCoins((c) => c + coinsGained);

    const updatedTray = tray.map((p, idx) =>
      idx === selectedPieceIdx ? { ...p, used: true } : p
    );
    const nextTray = updatedTray.every((p) => p.used) ? randomTray() : updatedTray;
    const nextIdx = nextTray.findIndex((p) => !p.used);

    setBlockGrid(nextGrid);
    setTray(nextTray);
    setSelectedPieceIdx(nextIdx >= 0 ? nextIdx : 0);

    if (!hasAnyValidMove(nextGrid, nextTray)) {
      finishRound(sessionCoins + coinsGained, score + pointsGained);
    }
  };

  // ================= COLOUR CRUSH LOGIC =================
  const resolveMatches = (grid) => {
    const toClear = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
    let matchedCount = 0;

    // Horizontal 3+
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE - 2; c++) {
        const val = grid[r][c];
        if (val !== null && val === grid[r][c + 1] && val === grid[r][c + 2]) {
          toClear[r][c] = toClear[r][c + 1] = toClear[r][c + 2] = true;
        }
      }
    }
    // Vertical 3+
    for (let c = 0; c < GRID_SIZE; c++) {
      for (let r = 0; r < GRID_SIZE - 2; r++) {
        const val = grid[r][c];
        if (val !== null && val === grid[r + 1][c] && val === grid[r + 2][c]) {
          toClear[r][c] = toClear[r + 1][c] = toClear[r + 2][c] = true;
        }
      }
    }

    const next = grid.map((row) => [...row]);
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (toClear[r][c]) {
          next[r][c] = null;
          matchedCount += 1;
        }
      }
    }

    // Gravity cascade refill
    if (matchedCount > 0) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const colVals = [];
        for (let r = GRID_SIZE - 1; r >= 0; r--) {
          if (next[r][c] !== null) colVals.push(next[r][c]);
        }
        for (let r = GRID_SIZE - 1; r >= 0; r--) {
          const idx = GRID_SIZE - 1 - r;
          next[r][c] =
            idx < colVals.length
              ? colVals[idx]
              : Math.floor(Math.random() * GEM_COLORS.length);
        }
      }
    }
    return { next, matchedCount };
  };

  const handleJewelTap = (r, c) => {
    if (paused || roundOver) return;
    if (!selectedCell) {
      setSelectedCell({ r, c });
      return;
    }
    const dr = Math.abs(selectedCell.r - r);
    const dc = Math.abs(selectedCell.c - c);
    if (dr + dc !== 1) {
      setSelectedCell({ r, c });
      return;
    }

    const swapped = jewelGrid.map((row) => [...row]);
    const temp = swapped[r][c];
    swapped[r][c] = swapped[selectedCell.r][selectedCell.c];
    swapped[selectedCell.r][selectedCell.c] = temp;

    const { next, matchedCount } = resolveMatches(swapped);
    setSelectedCell(null);

    if (matchedCount > 0) {
      setJewelGrid(next);
      const lineEquiv = Math.max(1, Math.floor(matchedCount / 3));
      const pts = matchedCount * 25;
      const earned = lineEquiv * coinsPerLine;
      setScore((s) => s + pts);
      setSessionCoins((cn) => cn + earned);
    }
  };

  // ================= ROUND OVER & AD SYNC =================
  const finishRound = (finalSessionCoins, finalScore) => {
    // 30s Post-Round Ad with "Wait, your score is revealing..." (UPDATE8)
    triggerTimedAd('post_round', async () => {
      setRoundOver(true);
      try {
        const res = await api.submitGameScore({
          user_id: user.id,
          mode,
          score: finalScore,
          coins_earned: finalSessionCoins,
          duration_sec: elapsedSec,
        });
        if (res?.user && onUserUpdated) {
          onUserUpdated(res.user);
        }
      } catch (_) {}
    });
  };

  const handleRetry = () => {
    // 15s Retry Ad on "Try Again and Win More Coins" (UPDATE8)
    triggerTimedAd('retry', () => {
      setRoundOver(false);
      setScore(0);
      setSessionCoins(0);
      setElapsedSec(0);
      setLevel(1);
      setBlockGrid(createEmptyGrid());
      setTray(randomTray());
      setJewelGrid(createJewelGrid());
    });
  };

  const handleExitPress = () => {
    Alert.alert('Exit Game', 'రౌండ్ ముగించి డాష్‌బోర్డ్‌కు వెళ్లాలనుకుంటున్నారా?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Finish & Exit',
        onPress: () => finishRound(sessionCoins, score),
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Top Bar: Timer, Nickname, Live Coins, Pause & Exit */}
      <View style={styles.header}>
        <View>
          <Text style={styles.modeTitle}>{mode} • LVL {level}</Text>
          <Text style={styles.metaTxt}>
            {user?.nickname || 'Player'} • ⏱ {formatTime(elapsedSec)}
          </Text>
        </View>

        <View style={styles.liveCoinPill}>
          <Text style={styles.liveCoinTxt}>+{sessionCoins} M</Text>
        </View>

        <View style={styles.ctrlRow}>
          <TouchableOpacity style={styles.ctrlBtn} onPress={() => setPaused(true)}>
            <Text style={styles.ctrlTxt}>❚❚</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.ctrlBtn, styles.exitBtn]} onPress={handleExitPress}>
            <Text style={styles.ctrlTxt}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Live Top Avatar Progress Bar synced across gameplay (UPDATE7) */}
      <View style={styles.avatarBar}>
        <View style={styles.avatarBarTop}>
          <Text style={styles.avatarBarLbl}>
            E-Gift Voucher {activeIndex + 1} (₹{Number(activeVoucher?.amount || 100).toLocaleString()})
          </Text>
          <Text style={styles.avatarBarPct}>{progressPct}%</Text>
        </View>
        <View style={styles.rail}>
          <View style={[styles.railFill, { width: `${progressPct}%` }]} />
          <View style={[styles.miniAvatar, { left: `${Math.min(88, Math.max(0, progressPct - 4))}%` }]}>
            <Text style={{ fontSize: 13 }}>🧑🏽‍🚀</Text>
          </View>
        </View>
      </View>

      {/* Strict Score-Gated Level Bar */}
      <View style={styles.scoreRow}>
        <Text style={styles.scoreTxt}>Score: {score}</Text>
        <Text style={styles.targetTxt}>Level {level + 1} Target: {levelTargetPoints} pts</Text>
      </View>

      {/* 8x8 3D Game Board */}
      <View style={styles.boardWrap}>
        {isBlockMode
          ? blockGrid.map((row, rIdx) => (
              <View key={rIdx} style={styles.gridRow}>
                {row.map((cellColor, cIdx) => (
                  <TouchableOpacity
                    key={cIdx}
                    style={[
                      styles.cell,
                      cellColor && {
                        backgroundColor: cellColor,
                        borderTopWidth: 3,
                        borderTopColor: 'rgba(255,255,255,0.65)',
                      },
                    ]}
                    onPress={() => handlePlaceBlock(rIdx, cIdx)}
                    activeOpacity={0.8}
                  />
                ))}
              </View>
            ))
          : jewelGrid.map((row, rIdx) => (
              <View key={rIdx} style={styles.gridRow}>
                {row.map((gemIdx, cIdx) => {
                  const isSel = selectedCell?.r === rIdx && selectedCell?.c === cIdx;
                  return (
                    <TouchableOpacity
                      key={cIdx}
                      style={[styles.cell, isSel && styles.selectedCell]}
                      onPress={() => handleJewelTap(rIdx, cIdx)}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.jewelOrb,
                          { backgroundColor: GEM_COLORS[gemIdx] },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
      </View>

      {/* Bottom Tray (Piece Selector for BLOCKK BLAST or End Round Button for COLOUR CRUSH) */}
      {isBlockMode ? (
        <View style={styles.trayRow}>
          {tray.map((piece, idx) => (
            <TouchableOpacity
              key={piece.uid}
              disabled={piece.used}
              onPress={() => setSelectedPieceIdx(idx)}
              style={[
                styles.traySlot,
                selectedPieceIdx === idx && !piece.used && styles.traySlotActive,
                piece.used && { opacity: 0.25 },
              ]}
            >
              <Text style={styles.pieceLabel}>{piece.id.toUpperCase()}</Text>
              <View style={styles.miniShapeWrap}>
                {piece.cells.map(([dr, dc], k) => (
                  <View
                    key={k}
                    style={[
                      styles.miniBlock,
                      {
                        backgroundColor: BLOCK_COLORS[piece.colorIdx],
                        top: dr * 11,
                        left: dc * 11,
                      },
                    ]}
                  />
                ))}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <TouchableOpacity
          style={styles.finishCrushBtn}
          onPress={() => finishRound(sessionCoins, score)}
        >
          <Text style={styles.finishCrushTxt}>COLLECT COINS & FINISH ROUND</Text>
        </TouchableOpacity>
      )}

      {/* Pause Modal */}
      <Modal visible={paused} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.popupCard}>
            <Text style={styles.popupTitle}>Game Paused</Text>
            <Text style={styles.popupSub}>Session M Coins: +{sessionCoins}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setPaused(false)}>
              <Text style={styles.primaryBtnTxt}>RESUME GAME</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                setPaused(false);
                finishRound(sessionCoins, score);
              }}
            >
              <Text style={styles.secondaryBtnTxt}>SAVE & EXIT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Round Over Summary Modal (UPDATE3 & UPDATE8) */}
      <Modal visible={roundOver} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.popupCard}>
            <Text style={styles.popupTitle}>Round Over!</Text>
            <Text style={styles.roundStat}>Final Score: {score}</Text>
            <Text style={styles.roundCoins}>Session Earned: +{sessionCoins} M Coins</Text>
            <Text style={styles.roundTotal}>
              Total Balance: {liveTotalCoins.toLocaleString()} M Coins ({progressPct}% of Voucher {activeIndex + 1})
            </Text>

            <TouchableOpacity style={styles.primaryBtn} onPress={handleRetry}>
              <Text style={styles.primaryBtnTxt}>Try Again and Win More Coins</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryBtn} onPress={onExitToDashboard}>
              <Text style={styles.secondaryBtnTxt}>Back to Dashboard</Text>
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modeTitle: { color: '#38BDF8', fontSize: 14, fontWeight: '900' },
  metaTxt: { color: '#94A3B8', fontSize: 11, fontWeight: '700' },
  liveCoinPill: {
    backgroundColor: '#29220A',
    borderWidth: 1,
    borderColor: '#FFD700',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  liveCoinTxt: { color: '#FFD700', fontWeight: '900', fontSize: 13 },
  ctrlRow: { flexDirection: 'row', gap: 6 },
  ctrlBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exitBtn: { backgroundColor: '#7F1D1D' },
  ctrlTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 12 },
  avatarBar: {
    backgroundColor: '#0B1120',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  avatarBarTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  avatarBarLbl: { color: '#E2E8F0', fontSize: 10, fontWeight: '800' },
  avatarBarPct: { color: '#FFD700', fontSize: 10, fontWeight: '900' },
  rail: { height: 8, backgroundColor: '#1E293B', borderRadius: 4, justifyContent: 'center' },
  railFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 4 },
  miniAvatar: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
    top: -7,
  },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  scoreTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  targetTxt: { color: '#4ADE80', fontSize: 12, fontWeight: '700' },
  boardWrap: {
    alignSelf: 'center',
    backgroundColor: '#0B1120',
    padding: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  gridRow: { flexDirection: 'row' },
  cell: {
    width: 36,
    height: 36,
    margin: 1.5,
    borderRadius: 6,
    backgroundColor: '#131C31',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedCell: {
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  jewelOrb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
  },
  trayRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  traySlot: {
    flex: 1,
    height: 62,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  traySlotActive: { borderColor: '#FFD700', borderWidth: 2 },
  pieceLabel: { color: '#64748B', fontSize: 8, fontWeight: '800', position: 'absolute', top: 4, right: 6 },
  miniShapeWrap: { width: 34, height: 24, position: 'relative' },
  miniBlock: { position: 'absolute', width: 10, height: 10, borderRadius: 2 },
  finishCrushBtn: {
    backgroundColor: '#E879F9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  finishCrushTxt: { color: '#05070D', fontWeight: '900', fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  popupCard: {
    width: '88%',
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  popupTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginBottom: 8 },
  popupSub: { color: '#FFD700', fontSize: 14, fontWeight: '700', marginBottom: 16 },
  roundStat: { color: '#CBD5E1', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  roundCoins: { color: '#FFD700', fontSize: 18, fontWeight: '900', marginBottom: 6 },
  roundTotal: { color: '#4ADE80', fontSize: 12, textAlign: 'center', marginBottom: 16 },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#FFD700',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryBtnTxt: { color: '#05070D', fontWeight: '900', fontSize: 13 },
  secondaryBtn: {
    width: '100%',
    backgroundColor: '#1E293B',
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryBtnTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});

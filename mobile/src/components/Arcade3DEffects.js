import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';

// GPU-Baked Realistic 3D Beveled Cube (for BLOCKK BLAST)
export const Cube3DCell = React.memo(({ colorSet, size = 34, isGhost = false }) => {
  if (!colorSet) {
    return <View style={[styles.emptyCell, { width: size, height: size }]} />;
  }

  return (
    <View
      style={[
        styles.cubeBase,
        {
          width: size - 2,
          height: size - 2,
          backgroundColor: colorSet.main,
          borderTopColor: colorSet.topLight,
          borderLeftColor: colorSet.sideLight,
          borderRightColor: colorSet.sideDark,
          borderBottomColor: colorSet.bottomDark,
          opacity: isGhost ? 0.35 : 1,
        },
      ]}
    >
      <View style={[styles.specularGloss, { backgroundColor: colorSet.gloss }]} />
      <View style={[styles.innerFacet, { borderColor: colorSet.innerBorder }]} />
    </View>
  );
});

// GPU-Baked Realistic 3D Faceted Crystal Jewel (for COLOUR CRUSH)
export const Crystal3DGem = React.memo(({ gem, size = 32, selected = false }) => {
  if (!gem) return <View style={{ width: size, height: size }} />;

  return (
    <View
      style={[
        styles.gemOuter,
        {
          width: size - 3,
          height: size - 3,
          backgroundColor: gem.main,
          borderTopColor: gem.highlight,
          borderLeftColor: gem.midLight,
          borderRightColor: gem.midDark,
          borderBottomColor: gem.deepShadow,
          transform: [{ scale: selected ? 1.12 : 1 }],
        },
        selected && styles.gemSelectedRing,
      ]}
    >
      <View
        style={[
          styles.gemCore,
          {
            backgroundColor: gem.core,
            borderTopColor: gem.highlight,
            borderBottomColor: gem.deepShadow,
          },
        ]}
      />
      <View style={styles.gemSparkle} />
    </View>
  );
});

// 18-Particle Object Pool for 60fps Zero-Lag 3D Shatter Explosion
export function ShatterParticlePool({ triggerId, originX, originY, color = '#FFD700' }) {
  const particles = useRef(
    Array.from({ length: 18 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 18;
      const dist = 45 + (i % 3) * 28;
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 18,
        anim: new Animated.Value(0),
      };
    })
  ).current;

  useEffect(() => {
    if (!triggerId) return;
    particles.forEach((p) => p.anim.setValue(0));
    Animated.parallel(
      particles.map((p) =>
        Animated.timing(p.anim, {
          toValue: 1,
          duration: 420,
          useNativeDriver: true,
        })
      )
    ).start();
  }, [triggerId]);

  if (!triggerId) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
      {particles.map((p, idx) => {
        const translateX = p.anim.interpolate({ inputRange: [0, 1], outputRange: [originX, originX + p.dx] });
        const translateY = p.anim.interpolate({ inputRange: [0, 1], outputRange: [originY, originY + p.dy + 35] });
        const scale = p.anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.15, 0] });
        const opacity = p.anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.9, 0] });

        return (
          <Animated.View
            key={idx}
            style={[
              styles.shard,
              {
                backgroundColor: color,
                opacity,
                transform: [{ translateX }, { translateY }, { scale }, { rotate: `${idx * 25}deg` }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

// Floating Arcade Combo & Time Bonus Banner (+2s / MEGA BLAST!)
export function FloatingComboBanner({ comboData }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!comboData?.id) return;
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 2, duration: 450, useNativeDriver: true }),
    ]).start();
  }, [comboData?.id]);

  if (!comboData?.id) return null;

  const translateY = anim.interpolate({ inputRange: [0, 1, 2], outputRange: [20, -10, -45] });
  const scale = anim.interpolate({ inputRange: [0, 1, 2], outputRange: [0.5, 1.15, 0.85] });
  const opacity = anim.interpolate({ inputRange: [0, 0.2, 1.5, 2], outputRange: [0, 1, 1, 0] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.comboBanner,
        { opacity, transform: [{ translateY }, { scale }] },
      ]}
    >
      <Text style={styles.comboTitle}>{comboData.title}</Text>
      {comboData.bonusSec > 0 && (
        <Text style={styles.comboBonus}>+{comboData.bonusSec}s TIME BONUS!</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  emptyCell: {
    backgroundColor: '#151923',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#1F2533',
    margin: 1,
  },
  cubeBase: {
    borderRadius: 7,
    borderTopWidth: 4,
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomWidth: 5,
    margin: 1,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 4,
  },
  specularGloss: {
    position: 'absolute',
    top: 2,
    left: 3,
    right: 3,
    height: '28%',
    borderRadius: 4,
    opacity: 0.45,
  },
  innerFacet: {
    width: '72%',
    height: '72%',
    borderRadius: 4,
    borderWidth: 1,
    opacity: 0.55,
  },
  gemOuter: {
    borderRadius: 10,
    borderTopWidth: 3.5,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderBottomWidth: 4.5,
    margin: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
  gemSelectedRing: {
    borderColor: '#FFFFFF',
    borderWidth: 2,
  },
  gemCore: {
    width: '58%',
    height: '58%',
    borderRadius: 5,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  gemSparkle: {
    position: 'absolute',
    top: 4,
    left: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    opacity: 0.85,
  },
  shard: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  comboBanner: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
    backgroundColor: 'rgba(13, 17, 26, 0.92)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFD700',
    alignItems: 'center',
    zIndex: 60,
  },
  comboTitle: {
    color: '#FFD700',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
  },
  comboBonus: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
});


import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Image, Animated, TouchableOpacity, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { wp, hp } from '../utils/responsive';

interface PremiumMarkerProps {
  avatar: string | null;
  name: string;
  text: string;
  hasMedia: boolean;
  isLive: boolean;
  isRecent: boolean;
  isSelected: boolean;
  onPress: () => void;
}

export const PremiumMarker: React.FC<PremiumMarkerProps> = ({
  avatar,
  name,
  text,
  hasMedia,
  isLive,
  isRecent,
  isSelected,
  onPress,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;

  // Glow animation for live users
  useEffect(() => {
    if (isLive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [isLive]);

  // Bounce animation on press
  const handlePressIn = () => {
    Animated.spring(bounceAnim, {
      toValue: 1,
      friction: 3,
      tension: 100,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(bounceAnim, {
      toValue: 0,
      friction: 3,
      tension: 100,
      useNativeDriver: true,
    }).start();
  };

  const glowScale = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.2],
  });

  const glowOpacity = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  const bounceScale = bounceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.15],
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={0.9}
      style={styles.container}
    >
      <Animated.View style={[
        styles.markerWrapper,
        { transform: [{ scale: bounceScale }] }
      ]}>
        {/* Glow Ring for Live Users */}
        {isLive && (
          <Animated.View 
            style={[
              styles.glowRing,
              { 
                transform: [{ scale: glowScale }],
                opacity: glowOpacity,
              }
            ]} 
          />
        )}

        {/* Story Ring for Media */}
        {hasMedia && (
          <View style={styles.storyRing}>
            <View style={styles.storyGradient} />
          </View>
        )}

        {/* Avatar Container */}
        <View style={[
          styles.avatarContainer,
          isSelected && styles.avatarSelected,
          isRecent && !isLive && styles.avatarRecent,
        ]}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{name?.charAt(0) || '?'}</Text>
            </View>
          )}
        </View>

        {/* Live Badge */}
        {isLive && (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
          </View>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: wp(60),
    height: wp(60),
  },
  markerWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glowRing: {
    position: 'absolute',
    width: wp(56),
    height: wp(56),
    borderRadius: wp(28),
    borderWidth: 3,
    borderColor: '#00D26A',
  },
  storyRing: {
    position: 'absolute',
    width: wp(52),
    height: wp(52),
    borderRadius: wp(26),
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyGradient: {
    width: wp(52),
    height: wp(52),
    borderRadius: wp(26),
    borderWidth: 3,
    borderColor: '#FF6B6B',
  },
  avatarContainer: {
    width: wp(44),
    height: wp(44),
    borderRadius: wp(22),
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
    overflow: 'hidden',
  },
  avatarSelected: {
    borderWidth: 3,
    borderColor: '#6C63FF',
    transform: [{ scale: 1.05 }],
  },
  avatarRecent: {
    opacity: 0.9,
  },
  avatar: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
  },
  avatarPlaceholder: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    backgroundColor: '#6C63FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  liveBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: wp(14),
    height: wp(14),
    borderRadius: wp(7),
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  liveDot: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
    backgroundColor: '#00D26A',
  },
});

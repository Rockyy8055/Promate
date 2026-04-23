import { Dimensions, Platform, StatusBar } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Base dimensions (iPhone 11 Pro - 375x812)
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

// Responsive scaling functions
export const wp = (width: number): number => {
  return (SCREEN_WIDTH * width) / BASE_WIDTH;
};

export const hp = (height: number): number => {
  return (SCREEN_HEIGHT * height) / BASE_HEIGHT;
};

// Font scaling with max limit to prevent huge fonts on tablets
export const fp = (fontSize: number): number => {
  const scale = SCREEN_WIDTH / BASE_WIDTH;
  const newSize = fontSize * scale;
  return Math.min(newSize, fontSize * 1.3);
};

// Responsive spacing
export const spacing = {
  xs: wp(4),
  sm: wp(8),
  md: wp(12),
  lg: wp(16),
  xl: wp(20),
  xxl: wp(24),
  xxxl: wp(32),
  screen: wp(16),
};

// Responsive padding/margin
export const padding = {
  screen: wp(16),
  card: wp(16),
  button: wp(16),
  input: wp(12),
};

// Responsive border radius
export const borderRadius = {
  sm: wp(4),
  md: wp(8),
  lg: wp(12),
  xl: wp(16),
  xxl: wp(20),
  full: wp(999),
};

// Responsive icon sizes
export const iconSize = {
  sm: wp(16),
  md: wp(20),
  lg: wp(24),
  xl: wp(28),
  xxl: wp(32),
  xxxl: wp(48),
};

// Responsive font sizes
export const fontSize = {
  caption: fp(10),
  xs: fp(12),
  sm: fp(13),
  md: fp(14),
  lg: fp(16),
  xl: fp(18),
  h4: fp(20),
  h3: fp(22),
  h2: fp(24),
  h1: fp(28),
  hero: fp(32),
};

// Screen dimensions
export const screen = {
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  isSmall: SCREEN_WIDTH < 360,
  isMedium: SCREEN_WIDTH >= 360 && SCREEN_WIDTH < 414,
  isLarge: SCREEN_WIDTH >= 414,
  isTablet: SCREEN_WIDTH >= 768,
};

// Safe area helpers
export const getSafeAreaTop = (): number => {
  if (Platform.OS === 'ios') {
    return SCREEN_HEIGHT >= 812 ? 44 : 20;
  }
  return StatusBar.currentHeight || 24;
};

export const getSafeAreaBottom = (): number => {
  if (Platform.OS === 'ios') {
    return SCREEN_HEIGHT >= 812 ? 34 : 0;
  }
  return 0;
};

// Responsive component dimensions
export const componentHeight = {
  button: hp(48),
  input: hp(52),
  header: hp(56),
  tab: hp(60),
  listItem: hp(72),
  card: hp(120),
};

export default {
  wp,
  hp,
  fp,
  spacing,
  padding,
  borderRadius,
  iconSize,
  fontSize,
  screen,
  componentHeight,
  getSafeAreaTop,
  getSafeAreaBottom,
};

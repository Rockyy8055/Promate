import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore, AppMode } from '../../stores/appStore';
import { COLORS, SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const ModeSelectionScreen: React.FC = () => {
  const { setAppMode } = useAppStore();

  const handleModeSelect = (mode: AppMode) => {
    setAppMode(mode);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>Promate</Text>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title}>What do you want to do?</Text>
        <Text style={styles.subtitle}>Choose your mode to get started</Text>

        {/* Mode Buttons */}
        <View style={styles.buttonsContainer}>
          {/* Need Help Button */}
          <TouchableOpacity
            style={[styles.modeButton, styles.needHelpButton]}
            onPress={() => handleModeSelect('need_help')}
            activeOpacity={0.8}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="help-circle" size={48} color={COLORS.primary} />
            </View>
            <Text style={styles.buttonTitle}>I Need Help</Text>
            <Text style={styles.buttonSubtitle}>Post tasks and get things done</Text>
            <View style={styles.buttonArrow}>
              <Ionicons name="arrow-forward" size={24} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          {/* Want to Earn Button */}
          <TouchableOpacity
            style={[styles.modeButton, styles.wantToEarnButton]}
            onPress={() => handleModeSelect('want_to_earn')}
            activeOpacity={0.8}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="wallet" size={48} color={COLORS.secondary} />
            </View>
            <Text style={[styles.buttonTitle, { color: COLORS.secondaryDark }]}>
              I Want to Earn
            </Text>
            <Text style={styles.buttonSubtitle}>Complete tasks and earn money</Text>
            <View style={styles.buttonArrow}>
              <Ionicons name="arrow-forward" size={24} color={COLORS.secondary} />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          You can switch modes anytime from the home screen
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  logo: {
    fontSize: fontSize.hero,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: wp(1),
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxxl,
  },
  title: {
    fontSize: fontSize.h1,
    fontWeight: '700',
    color: COLORS.gray900,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.lg,
    color: COLORS.gray500,
    textAlign: 'center',
    marginBottom: spacing.xxxl,
  },
  buttonsContainer: {
    gap: spacing.xl,
  },
  modeButton: {
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.xl,
    padding: spacing.xxl,
    minHeight: hp(180),
    justifyContent: 'center',
    alignItems: 'flex-start',
    borderWidth: 2,
    ...SHADOWS.medium,
  },
  needHelpButton: {
    borderColor: COLORS.primaryLight,
  },
  wantToEarnButton: {
    borderColor: COLORS.secondaryLight,
  },
  iconContainer: {
    marginBottom: spacing.xl,
  },
  buttonTitle: {
    fontSize: fontSize.h3,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: spacing.sm,
  },
  buttonSubtitle: {
    fontSize: fontSize.md,
    color: COLORS.gray500,
    marginBottom: spacing.xl,
  },
  buttonArrow: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
  },
  footer: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
    alignItems: 'center',
  },
  footerText: {
    fontSize: fontSize.sm,
    color: COLORS.gray400,
    textAlign: 'center',
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../config/theme';
import { useTheme } from '../../hooks/useTheme';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';

export const AboutScreen: React.FC = ({ navigation }: any) => {
  const { colors, isDark } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.gray700} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>About ProMate</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Logo/Icon */}
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="people" size={48} color={COLORS.primary} />
          </View>
          <Text style={[styles.appName, { color: colors.primary }]}>ProMate</Text>
          <Text style={[styles.tagline, { color: colors.gray500 }]}>Connect. Collaborate. Experience.</Text>
        </View>

        {/* About Content */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.paragraph, { color: colors.gray800 }]}>
            ProMate is a real-time, location-based platform designed to bring people together instantly. It helps you discover what's happening around you, connect with nearby people, and turn everyday moments into meaningful interactions.
          </Text>

          <Text style={[styles.paragraph, { color: colors.gray800 }]}>
            Whether you're looking to hang out, find teammates for a game, get quick help, or simply explore what others are up to, ProMate makes it effortless. Instead of scrolling endlessly or waiting, you can see live activities near you and join instantly.
          </Text>

          <Text style={[styles.paragraph, { color: colors.gray800 }]}>
            ProMate is built for real life - not just online connections, but real-world experiences. From spontaneous chai meetups to urgent help requests, from fun activities to productive tasks, everything happens in real time, right where you are.
          </Text>

          <Text style={[styles.paragraph, { color: colors.gray800 }]}>
            With features like live activity sharing, instant connection, map-based discovery, and a trusted community system, ProMate creates a space where opportunities are always around you.
          </Text>

          <Text style={[styles.paragraph, { color: colors.gray800 }]}>
            It's not just an app - it's a way to connect, collaborate, and experience life beyond your screen.
          </Text>
        </View>

        {/* Features */}
        <View style={[styles.featuresCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.featuresTitle, { color: colors.gray900 }]}>Key Features</Text>
          <View style={styles.featureRow}>
            <Ionicons name="map" size={20} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.gray700 }]}>Map-based discovery</Text>
          </View>
          <View style={styles.featureRow}>
            <Ionicons name="flash" size={20} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.gray700 }]}>Real-time activities</Text>
          </View>
          <View style={styles.featureRow}>
            <Ionicons name="chatbubbles" size={20} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.gray700 }]}>Instant messaging</Text>
          </View>
          <View style={styles.featureRow}>
            <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.gray700 }]}>Trusted community</Text>
          </View>
        </View>

        {/* Developer Credit */}
        <View style={styles.creditContainer}>
          <Text style={[styles.developerCredit, { color: colors.gray600 }]}>
            Designed and developed by Shreyas Samraat❤️
          </Text>
        </View>

        {/* Version */}
        <Text style={[styles.version, { color: colors.gray400 }]}>Version 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerTitle: {
    flex: 1,
    fontSize: fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSpacer: {
    width: wp(40),
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoCircle: {
    width: wp(100),
    height: wp(100),
    borderRadius: wp(50),
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  appName: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    marginTop: spacing.sm,
  },
  tagline: {
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  card: {
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...SHADOWS.medium,
  },
  paragraph: {
    fontSize: fontSize.md,
    lineHeight: hp(24),
    marginBottom: spacing.md,
  },
  featuresCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...SHADOWS.light,
  },
  featuresTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  featureText: {
    fontSize: fontSize.md,
  },
  creditContainer: {
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  creditText: {
    fontSize: fontSize.sm,
    marginBottom: spacing.xs,
  },
  developerName: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  heartText: {
    fontSize: fontSize.sm,
  },
  version: {
    textAlign: 'center',
    fontSize: fontSize.xs,
    marginTop: spacing.lg,
  },
});

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { wp, hp, spacing, borderRadius, fontSize } from '../utils/responsive';

interface PremiumEmptyStateProps {
  onPostPress: () => void;
  colors: any;
}

export const PremiumEmptyState: React.FC<PremiumEmptyStateProps> = ({ onPostPress, colors }) => {
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <View style={styles.iconContainer}>
        <View style={[styles.iconCircle, { backgroundColor: colors.primary + '15' }]}>
          <Ionicons name="flame-outline" size={40} color={colors.primary} />
        </View>
      </View>
      
      <Text style={[styles.title, { color: colors.gray900 }]}>
        No one around yet
      </Text>
      
      <Text style={[styles.subtitle, { color: colors.gray500 }]}>
        Be the first to start something awesome!
      </Text>
      
      <TouchableOpacity
        style={[styles.ctaButton, { backgroundColor: colors.primary }]}
        onPress={onPostPress}
        activeOpacity={0.9}
      >
        <Ionicons name="add-circle" size={20} color="#fff" />
        <Text style={styles.ctaText}>Create Activity</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: hp(140),
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  iconContainer: {
    marginBottom: spacing.lg,
  },
  iconCircle: {
    width: wp(80),
    height: wp(80),
    borderRadius: wp(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    gap: 8,
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

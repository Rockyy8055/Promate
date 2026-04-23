import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { COLORS, SHADOWS } from '../../config/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../stores/appStore';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { acceptTerms } from '../../services/api';

interface LegalAgreementScreenProps {
  navigation: any;
  route: any;
}

export const LegalAgreementScreen: React.FC<LegalAgreementScreenProps> = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { setTermsAccepted } = useAppStore();
  const [isChecked, setIsChecked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleAccept = async () => {
    if (!isChecked || isLoading) return;

    setIsLoading(true);
    try {
      // Update in Supabase via API
      const result = await acceptTerms();

      if (!result.success) {
        Alert.alert('Error', result.error || 'Failed to accept terms');
        setIsLoading(false);
        return;
      }

      // Save in AsyncStorage for quick local check
      await AsyncStorage.setItem('terms_accepted', 'true');
      await AsyncStorage.setItem('terms_accepted_at', new Date().toISOString());

      // Update app store state
      setTermsAccepted(true);

      // Navigate to Mode Selection (using reset to clear stack)
      navigation.reset({
        index: 0,
        routes: [{ name: 'ModeSelection' as never }],
      });
    } catch (error) {
      console.error('Error accepting terms:', error);
      Alert.alert('Error', 'Failed to accept terms. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderSection = (title: string, content: string | string[]) => (
    <View style={[styles.section, { backgroundColor: colors.surface }]}>
      <Text style={[styles.sectionTitle, { color: colors.primary }]}>{title}</Text>
      {Array.isArray(content) ? (
        content.map((item, index) => (
          <View key={index} style={styles.bulletItem}>
            <Text style={[styles.bullet, { color: colors.gray400 }]}>•</Text>
            <Text style={[styles.sectionText, { color: colors.gray700 }]}>{item}</Text>
          </View>
        ))
      ) : (
        <Text style={[styles.sectionText, { color: colors.gray700 }]}>{content}</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <View style={styles.headerIcon}>
          <Ionicons name="document-text" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>
          Terms & Conditions & Privacy Policy
        </Text>
        <Text style={[styles.headerSubtitle, { color: colors.gray500 }]}>
          Please read carefully before continuing
        </Text>
      </View>

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
      >
        {/* Section 1: Platform Role */}
        {renderSection(
          '1. Platform Role',
          'Promate is a technology platform that connects users who need tasks completed with independent individuals ("Runners").\n\nPromate does not provide services directly and does not control how tasks are performed.'
        )}

        {/* Section 2: User Responsibilities */}
        {renderSection('2. User Responsibilities', [
          'Users must post only legal and safe tasks',
          'Users must provide accurate details',
          'Runners must read tasks carefully',
          'Runners must execute tasks responsibly',
        ])}

        {/* Section 3: Prohibited Tasks */}
        {renderSection('3. Prohibited Tasks', [
          'Users must NOT post illegal tasks',
          'Users must NOT request harmful or dangerous actions',
          'Users must NOT violate Indian laws',
        ])}

        {/* Section 4: Task Execution Disclaimer */}
        {renderSection(
          '4. Task Execution Disclaimer',
          'Once a task is accepted, it is an agreement between users. Promate is not responsible for the execution, quality, or outcome of any task.'
        )}

        {/* Section 5: Limitation of Liability */}
        {renderSection('5. Limitation of Liability', [
          'Promate is not responsible for task quality',
          'Promate is not responsible for delays or failures',
          'Promate is not responsible for loss or damage',
          'Promate is not responsible for disputes between users',
        ])}

        {/* Section 6: Payments */}
        {renderSection('6. Payments', [
          'The platform may charge service fees for transactions',
          'Payments are handled via third-party payment providers',
          'All payment processing is subject to the provider\'s terms',
        ])}

        {/* Section 7: Privacy Policy */}
        {renderSection('7. Privacy Policy', [
          'We collect: phone number, location, and task data',
          'We use data to operate the app and improve service',
          'We do not sell personal data to third parties',
          'Your data is protected as per applicable laws',
        ])}

        {/* Section 8: Account Control */}
        {renderSection(
          '8. Account Control',
          'Promate reserves the right to suspend or block users for misuse, violation of terms, or fraudulent activity without prior notice.'
        )}

        {/* Section 9: Agreement */}
        {renderSection(
          '9. Agreement',
          'By continuing, you acknowledge that you have read, understood, and agree to all the terms and conditions outlined above.'
        )}

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Bottom Section */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={[styles.bottomSection, { backgroundColor: colors.surface, borderTopColor: colors.gray200 }]}>
          {/* Checkbox */}
          <TouchableOpacity
            style={styles.checkboxContainer}
            onPress={() => setIsChecked(!isChecked)}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.checkbox,
                { borderColor: isChecked ? colors.primary : colors.gray400 },
                isChecked && { backgroundColor: colors.primary },
              ]}
            >
              {isChecked && <Ionicons name="checkmark" size={16} color={COLORS.white} />}
            </View>
            <Text style={[styles.checkboxLabel, { color: colors.gray700 }]}>
              I have read and agree to the Terms & Conditions and Privacy Policy
            </Text>
          </TouchableOpacity>

          {/* Continue Button */}
          <TouchableOpacity
            style={[
              styles.continueButton,
              { backgroundColor: isChecked ? colors.primary : colors.gray300 },
            ]}
            onPress={handleAccept}
            disabled={!isChecked || isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Text style={styles.continueButtonText}>Continue</Text>
                <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  headerIcon: {
    marginBottom: spacing.sm,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
  },
  section: {
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...SHADOWS.light,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  sectionText: {
    fontSize: fontSize.sm,
    lineHeight: hp(22),
  },
  bulletItem: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  bullet: {
    fontSize: fontSize.sm,
    marginRight: spacing.xs,
  },
  bottomSpacing: {
    height: spacing.lg,
  },
  bottomSection: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  checkbox: {
    width: wp(22),
    height: wp(22),
    borderRadius: wp(4),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    marginTop: hp(2),
  },
  checkboxLabel: {
    flex: 1,
    fontSize: fontSize.sm,
    lineHeight: hp(20),
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    paddingVertical: hp(14),
    gap: spacing.sm,
  },
  continueButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.white,
  },
});

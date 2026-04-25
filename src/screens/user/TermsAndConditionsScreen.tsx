import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useNavigation } from '@react-navigation/native';
import { useAppStore } from '../../stores/appStore';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';

interface TermsAndConditionsScreenProps {
  isModal?: boolean;
  onAccept?: () => void;
  showAcceptButton?: boolean;
  showAcceptedStatus?: boolean;
}

export const TermsAndConditionsScreen: React.FC<TermsAndConditionsScreenProps> = ({
  isModal = false,
  onAccept,
  showAcceptButton = true,
  showAcceptedStatus = false,
}) => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation();
  const { termsAccepted, setTermsAccepted } = useAppStore();
  const [isChecked, setIsChecked] = useState(false);

  // Determine if we should show accepted status
  const isAlreadyAccepted = termsAccepted || showAcceptedStatus;

  const handleAccept = () => {
    if (isChecked) {
      // Save to AsyncStorage via appStore
      setTermsAccepted(true);
      
      // Call onAccept callback if provided (for RootNavigator flow)
      if (onAccept) {
        onAccept();
      } else {
        // For ProfileScreen flow - go back
        navigation.goBack();
      }
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        {isModal ? (
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="close" size={24} color={colors.gray900} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.gray900} />
          </TouchableOpacity>
        )}
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>
          Terms & Conditions
        </Text>
        <View style={styles.headerRight} />
      </View>

      {/* Scrollable Content */}
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.introText, { color: colors.gray700 }]}>
          Please read these terms and conditions carefully before using Promate.
        </Text>

        {/* Section 1 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            1. Platform Nature
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Promate is a technology platform that helps connect individuals who request help ("Users") with independent individuals willing to perform tasks ("Runners").{'\n\n'}
            Promate acts solely as an intermediary platform and does not directly perform tasks, employ runners, or control how tasks are executed.
          </Text>
        </View>

        {/* Section 2 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            2. Permitted Use
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Promate may only be used for lawful, safe, and legitimate tasks, including but not limited to:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Deliveries</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Pickups</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Errands</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>General assistance tasks</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Users must not post unlawful, dangerous, fraudulent, or prohibited tasks.
          </Text>
        </View>

        {/* Section 3 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            3. Prohibited Activities
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            The following are strictly prohibited:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Illegal activities</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Fraudulent conduct</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Harmful or unsafe requests</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Any activity violating Indian law</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Promate reserves the right to suspend accounts, cooperate with authorities, and disclose information where legally required.
          </Text>
        </View>

        {/* Section 4 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            4. User Responsibility
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Task Posters are responsible for:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Accuracy of task details</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Legality of task requests</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Runners are responsible for:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Reviewing tasks before accepting</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Executing tasks lawfully and responsibly</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Users interact at their own discretion and risk.
          </Text>
        </View>

        {/* Section 5 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            5. Limitation of Liability
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            To the maximum extent permitted by law, Promate is not liable for:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Disputes between users</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Errors in task execution</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Loss, damage, or delays arising from user conduct</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Acts or omissions of independent users</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Promate's role is limited to facilitating connections between users.
          </Text>
        </View>

        {/* Section 6 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            6. Reporting Misuse
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            If unlawful or abusive activity is suspected, Promate may:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Remove content</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Suspend accounts</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Report misconduct to relevant authorities</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Share information when legally required</Text>
          </View>
        </View>

        {/* Section 7 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            7. Data We Collect
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            We may collect:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Phone number</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Location data</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Task-related information</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Basic account information</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            This data is used solely to operate and improve the service.
          </Text>
        </View>

        {/* Section 8 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            8. Data Use
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            We use collected data to:
          </Text>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Match users and runners</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Operate the platform</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Improve trust and safety</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
            <Text style={[styles.listText, { color: colors.gray700 }]}>Comply with legal obligations</Text>
          </View>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            We do not sell personal data.
          </Text>
        </View>

        {/* Section 9 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            9. Payments
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            Payments may be processed through third-party providers. Applicable service fees may apply.
          </Text>
        </View>

        {/* Section 10 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>
            10. Acceptance
          </Text>
          <Text style={[styles.sectionText, { color: colors.gray700 }]}>
            By using Promate, you acknowledge and agree to these terms.
          </Text>
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Bottom Section */}
      <View style={[styles.bottomSection, { backgroundColor: colors.background }]}>
        {isAlreadyAccepted ? (
          <View style={[styles.acceptedContainer, { backgroundColor: colors.success + '20' }]}>
            <Ionicons name="checkmark-circle" size={24} color={colors.success} />
            <Text style={[styles.acceptedText, { color: colors.success }]}>
              Terms Accepted
            </Text>
          </View>
        ) : showAcceptButton ? (
          <>
            {/* Checkbox */}
            <TouchableOpacity
              style={styles.checkboxRow}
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
                {isChecked && <Ionicons name="checkmark" size={16} color="#fff" />}
              </View>
              <Text style={[styles.checkboxLabel, { color: colors.gray700 }]}>
                I accept the Privacy Policy & Terms of Use
              </Text>
            </TouchableOpacity>

            {/* Accept Button */}
            <TouchableOpacity
              style={[
                styles.acceptButton,
                { backgroundColor: isChecked ? colors.primary : colors.gray300 },
              ]}
              onPress={handleAccept}
              disabled={!isChecked}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.acceptButtonText,
                  { color: isChecked ? '#fff' : colors.gray500 },
                ]}
              >
                Accept
              </Text>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  backButton: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerRight: {
    width: wp(40),
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  introText: {
    fontSize: fontSize.md,
    lineHeight: fontSize.md * 1.5,
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  sectionText: {
    fontSize: fontSize.md,
    lineHeight: fontSize.md * 1.5,
    marginBottom: spacing.sm,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  bullet: {
    fontSize: fontSize.md,
    marginRight: spacing.xs,
    marginTop: 2,
  },
  listText: {
    fontSize: fontSize.md,
    flex: 1,
    lineHeight: fontSize.md * 1.4,
  },
  bottomSpacing: {
    height: hp(20),
  },
  bottomSection: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  checkbox: {
    width: wp(24),
    height: wp(24),
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  checkboxLabel: {
    fontSize: fontSize.md,
    flex: 1,
  },
  acceptButton: {
    paddingVertical: hp(14),
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  acceptedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(14),
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  acceptedText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
});

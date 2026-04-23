import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Input } from '../../components';
import { COLORS, SHADOWS, SIZES } from '../../config/theme';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';
import { useAuthStore } from '../../stores/authStore';
import { AuthStackParamList } from '../../navigation/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'PhoneEntry'>;

export const PhoneEntryScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { signInWithPhone, isLoading, error, clearError } = useAuthStore();
  const [phone, setPhone] = useState('');

  const handleSendOtp = async () => {
    clearError();
    
    if (!phone || phone.length < 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return;
    }

    const formattedPhone = `+91${phone}`;
    const result = await signInWithPhone(formattedPhone);

    if (result.success) {
      navigation.navigate('OtpVerification', { phone: formattedPhone });
    } else {
      Alert.alert('Error', result.error || 'Failed to send OTP');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Image
              source={require('../../../assets/promate_logo.png')}
              style={styles.logo}
            />
            <Text style={styles.title}>Welcome to Promate</Text>
            <Text style={styles.subtitle}>
              Enter your phone number to get started
            </Text>
          </View>

          <View style={styles.form}>
            <Input
              label="Phone Number"
              placeholder="Enter your phone number"
              value={phone}
              onChangeText={(text) => setPhone(text.replace(/[^0-9]/g, ''))}
              keyboardType="phone-pad"
              maxLength={10}
              leftIcon={
                <Text style={styles.countryCode}>+91</Text>
              }
              containerStyle={styles.inputContainer}
            />

            {error && <Text style={styles.errorText}>{error}</Text>}

            <Button
              title="Send OTP"
              onPress={handleSendOtp}
              loading={isLoading}
              style={styles.button}
            />

            <Text style={styles.terms}>
              By continuing, you agree to our{' '}
              <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
              <Text style={styles.termsLink}>Privacy Policy</Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  header: {
    alignItems: 'center',
    marginTop: hp(60),
    marginBottom: spacing.xxxl,
  },
  logo: {
    width: wp(100),
    height: wp(100),
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: spacing.xxl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  title: {
    fontSize: fontSize.h1,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.lg,
    color: COLORS.gray500,
    textAlign: 'center',
  },
  form: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: spacing.xxl,
  },
  countryCode: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.gray600,
    marginLeft: spacing.sm,
  },
  errorText: {
    color: COLORS.error,
    fontSize: fontSize.md,
    textAlign: 'center',
    marginBottom: spacing.screen,
  },
  button: {
    marginTop: spacing.sm,
  },
  terms: {
    fontSize: fontSize.xs,
    color: COLORS.gray500,
    textAlign: 'center',
    marginTop: spacing.xxl,
    lineHeight: hp(18),
  },
  termsLink: {
    color: COLORS.primary,
    fontWeight: '600',
  },
});

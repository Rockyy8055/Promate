import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Input } from '../../components';
import { COLORS, SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';
import { useAuthStore } from '../../stores/authStore';
import { AuthStackParamList } from '../../navigation/types';
import { supabase } from '../../config/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Role = 'user' | 'runner';

export const ProfileSetupScreen: React.FC = () => {
  const { user, updateProfile } = useAuthStore();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('user');
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter your name');
      return;
    }

    setIsLoading(true);
    try {
      // Update role in users table
      const { error: userError } = await supabase
        .from('users')
        .update({ role })
        .eq('id', user?.id);

      if (userError) throw userError;

      // Update name in profiles table (upsert)
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          user_id: user?.id,
          name: name.trim(),
        });

      if (profileError) throw profileError;

      updateProfile({ name: name.trim() });
      
      // Navigate to Legal Agreement
      navigation.navigate('LegalAgreement');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  const roleOptions: { value: Role; label: string; description: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    {
      value: 'user',
      label: 'I Need Help',
      description: 'Get tasks done by reliable runners',
      icon: 'person-outline',
    },
    {
      value: 'runner',
      label: 'I Want to Earn',
      description: 'Complete tasks and earn money',
      icon: 'bicycle-outline',
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Complete Your Profile</Text>
          <Text style={styles.subtitle}>
            Tell us a bit about yourself to get started
          </Text>
        </View>

        <View style={styles.form}>
          <Input
            label="Full Name"
            placeholder="Enter your full name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            containerStyle={styles.inputContainer}
          />

          <Text style={styles.roleLabel}>I want to...</Text>
          <View style={styles.roleContainer}>
            {roleOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.roleCard,
                  role === option.value && styles.roleCardSelected,
                ]}
                onPress={() => setRole(option.value)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.roleIcon,
                    role === option.value && styles.roleIconSelected,
                  ]}
                >
                  <Ionicons
                    name={option.icon}
                    size={28}
                    color={role === option.value ? COLORS.white : COLORS.primary}
                  />
                </View>
                <View style={styles.roleContent}>
                  <Text
                    style={[
                      styles.roleTitle,
                      role === option.value && styles.roleTitleSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Text style={styles.roleDescription}>{option.description}</Text>
                </View>
                {role === option.value && (
                  <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>

          <Button
            title="Get Started"
            onPress={handleSave}
            loading={isLoading}
            style={styles.button}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  header: {
    marginTop: spacing.xxxl,
    marginBottom: spacing.xxxl,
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
  },
  form: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: spacing.xxxl,
  },
  roleLabel: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.gray700,
    marginBottom: spacing.sm,
  },
  roleContainer: {
    gap: spacing.sm,
    marginBottom: spacing.xxxl,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.md,
    padding: spacing.screen,
    borderWidth: 2,
    borderColor: COLORS.gray200,
    ...SHADOWS.light,
  },
  roleCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  },
  roleIcon: {
    width: wp(56),
    height: wp(56),
    borderRadius: wp(28),
    backgroundColor: COLORS.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  roleIconSelected: {
    backgroundColor: COLORS.primary,
  },
  roleContent: {
    flex: 1,
  },
  roleTitle: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: hp(4),
  },
  roleTitleSelected: {
    color: COLORS.primary,
  },
  roleDescription: {
    fontSize: fontSize.md,
    color: COLORS.gray500,
  },
  button: {
    marginTop: 'auto',
  },
});

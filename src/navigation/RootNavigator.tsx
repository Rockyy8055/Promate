import React, { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuthStore } from '../stores/authStore';
import { useAppStore } from '../stores/appStore';
import { AuthNavigator } from './AuthNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { LocationPickerScreen } from '../screens/location/LocationPickerScreen';
import { ChatScreen } from '../screens/chat/ChatScreen';
import { MateChatScreen } from '../screens/chat/MateChatScreen';
import { AboutScreen } from '../screens/user/AboutScreen';
import { TermsAndConditionsScreen } from '../screens/user/TermsAndConditionsScreen';
import { checkTermsAcceptance } from '../services/api';

const Stack = createNativeStackNavigator();

export const RootNavigator = () => {
  const { isAuthenticated } = useAuthStore();
  const { termsAccepted, setTermsAccepted, checkLocalTermsAcceptance } = useAppStore();
  const [isCheckingTerms, setIsCheckingTerms] = useState(true);

  useEffect(() => {
    const checkTerms = async () => {
      if (!isAuthenticated) {
        setIsCheckingTerms(false);
        return;
      }

      try {
        // First check local store/AsyncStorage
        await checkLocalTermsAcceptance();
        
        // If not accepted locally, check with Supabase
        if (!useAppStore.getState().termsAccepted) {
          const result = await checkTermsAcceptance();
          if (result.accepted) {
            setTermsAccepted(true);
          }
        }
      } catch (error) {
        console.error('Error checking terms:', error);
      } finally {
        setIsCheckingTerms(false);
      }
    };

    checkTerms();
  }, [isAuthenticated]);

  // Show loading while checking terms
  if (isAuthenticated && isCheckingTerms) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  // Not authenticated - show auth flow
  if (!isAuthenticated) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Auth" component={AuthNavigator} />
      </Stack.Navigator>
    );
  }

  // Authenticated but terms not accepted - show terms screen
  if (!termsAccepted) {
    return (
      <TermsAndConditionsScreen
        isModal={true}
        onAccept={() => setTermsAccepted(true)}
        showAcceptButton={true}
        showAcceptedStatus={false}
      />
    );
  }

  // Authenticated - show main app with tab navigation
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabNavigator} />
      <Stack.Screen name="LocationPicker" component={LocationPickerScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="MateChat" component={MateChatScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="TermsAndConditions" component={TermsAndConditionsScreen} />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

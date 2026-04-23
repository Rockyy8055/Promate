import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RunnerHomeScreen } from '../screens/runner/RunnerHomeScreen';
import { TaskListScreen } from '../screens/runner/TaskListScreen';
import { WalletScreen } from '../screens/user/WalletScreen';
import { ProfileScreen } from '../screens/user/ProfileScreen';
import { COLORS } from '../config/theme';
import { RunnerStackParamList } from './types';

const Tab = createBottomTabNavigator<RunnerStackParamList>();

export const RunnerTabNavigator = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';

          switch (route.name) {
            case 'RunnerHome':
              iconName = focused ? 'radio-button-on' : 'radio-button-off';
              break;
            case 'TaskList':
              iconName = focused ? 'list' : 'list-outline';
              break;
            case 'RunnerWallet':
              iconName = focused ? 'wallet' : 'wallet-outline';
              break;
            case 'RunnerProfile':
              iconName = focused ? 'person' : 'person-outline';
              break;
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: COLORS.secondary,
        tabBarInactiveTintColor: COLORS.gray400,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopWidth: 1,
          borderTopColor: COLORS.gray200,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '500',
        },
      })}
    >
      <Tab.Screen 
        name="RunnerHome" 
        component={RunnerHomeScreen} 
        options={{ tabBarLabel: 'Status' }}
      />
      <Tab.Screen 
        name="TaskList" 
        component={TaskListScreen} 
        options={{ tabBarLabel: 'Tasks' }}
      />
      <Tab.Screen 
        name="RunnerWallet" 
        component={WalletScreen} 
        options={{ tabBarLabel: 'Earnings' }}
      />
      <Tab.Screen 
        name="RunnerProfile" 
        component={ProfileScreen} 
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
};

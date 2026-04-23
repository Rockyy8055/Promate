import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DashboardScreen } from '../screens/admin/DashboardScreen';
import { UserManagementScreen } from '../screens/admin/UserManagementScreen';
import { TaskManagementScreen } from '../screens/admin/TaskManagementScreen';
import { AdminStackParamList } from './types';

const Stack = createNativeStackNavigator<AdminStackParamList>();

export const AdminNavigator = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="AdminHome" component={DashboardScreen} />
      <Stack.Screen name="AdminUsers" component={UserManagementScreen} />
      <Stack.Screen name="AdminTasks" component={TaskManagementScreen} />
    </Stack.Navigator>
  );
};

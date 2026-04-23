import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { UserTabNavigator } from './UserTabNavigator';
import { CreateTaskScreen } from '../screens/user/CreateTaskScreen';
import { TaskDetailsScreen } from '../screens/user/TaskDetailsScreen';
import { PaymentScreen } from '../screens/user/PaymentScreen';
import { AboutScreen } from '../screens/user/AboutScreen';

const Stack = createNativeStackNavigator();

export const UserStackNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={UserTabNavigator} />
      <Stack.Screen name="CreateTask" component={CreateTaskScreen} />
      <Stack.Screen name="TaskDetails" component={TaskDetailsScreen} />
      <Stack.Screen name="Payment" component={PaymentScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
    </Stack.Navigator>
  );
};

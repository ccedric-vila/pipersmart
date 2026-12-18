import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DashboardScreen from '../Screen/Admin/DashboardScreen'; // This should be Dashboard.js
import AdminProfileScreen from '../Screen/Admin/AdminProfileScreen';
import AdminUpdateProfileScreen from '../Screen/Admin/AdminUpdateProfileScreen';
import LoginScreen from '../Screen/User/LoginScreen';
import ForgotPassword from '../Screen/User/ForgotPassword';
import SettingsScreen from '../Screen/User/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function AdminStack() {
  return (
    <Stack.Navigator initialRouteName="AdminDashboard">
      <Stack.Screen name="AdminDashboard" component={DashboardScreen} />
      <Stack.Screen name="AdminProfile" component={AdminProfileScreen} />
      <Stack.Screen name="AdminUpdateProfile" component={AdminUpdateProfileScreen} />
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ForgotPassword" component={ForgotPassword} options={{ headerShown: false }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

// UserStack.js
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '../Screen/User/LoginScreen'; // This is correct
import RegisterScreen from '../Screen/User/RegisterScreen';
import LandingScreen from '../Screen/User/LandingScreen';
import HomeScreen from '../Screen/User/HomeScreen';
import BuyerDashboardScreen from '../Screen/User/BuyerDashboardScreen';
import BuyerAnalysisRestrictedScreen from '../Screen/User/BuyerAnalysisRestrictedScreen';
import FarmerMarketplaceScreen from '../Screen/User/FarmerMarketplaceScreen';
import MarketplaceBrowseScreen from '../Screen/User/MarketplaceBrowseScreen';
import AboutScreen from '../Screen/User/AboutScreen';
import ContactScreen from '../Screen/User/ContactScreen';
import ProfileScreen from '../Screen/User/ProfileScreen';
import UpdateProfileScreen from '../Screen/User/UpdateProfileScreen';
import ForgotPassword from '../Screen/User/ForgotPassword';
import ChangePassword from '../Screen/User/ChangePassword';
import WeatherScreen from '../Screen/User/WeatherScreen';
import MacromappingScreen from '../Screen/User/MacromappingScreen';
import TestMapScreen from '../Screen/User/TestMapScreen';
import BoundingBoxScreen from '../Screen/User/BoundingBoxScreen';
import LeafAnalysisScreen from '../Screen/User/LeafAnalysisScreen';
import OnnxWasmPocScreen from '../Screen/User/OnnxWasmPocScreen';
import BungaRipenessScreen from '../Screen/User/BungaRipenessScreen';
import ForumScreen from '../Screen/User/ForumScreen';
import MessengerScreen from '../Screen/User/MessengerScreen';
import KnowledgeScreen from '../Screen/User/KnowledgeScreen';
import PiperbotScreen from '../Screen/User/piperbotScreen';
import RecentActivitiesScreen from '../Screen/User/RecentActivitiesScreen';
import SettingsScreen from '../Screen/User/SettingsScreen';

const Stack = createNativeStackNavigator();

export default function UserStack({ userRole }) {
  const isBuyer = userRole === 'buyer';
  const homeScreen = isBuyer ? BuyerDashboardScreen : HomeScreen;
  const analysisScreen = isBuyer ? BuyerAnalysisRestrictedScreen : LeafAnalysisScreen;
  const bungaScreen = isBuyer ? BuyerAnalysisRestrictedScreen : BungaRipenessScreen;
  const boundingBoxScreen = isBuyer ? BuyerAnalysisRestrictedScreen : BoundingBoxScreen;

  return (
    <Stack.Navigator initialRouteName={userRole ? 'UserHome' : 'Index'}>
      <Stack.Screen
        name="Index"
        component={LandingScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Login" 
        component={LoginScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Register" 
        component={RegisterScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="UserHome" 
        component={homeScreen}
        options={{ headerShown: false }}
      />
      {!isBuyer && (
        <Stack.Screen
          name="FarmerMarketplace"
          component={FarmerMarketplaceScreen}
          options={{ headerShown: false }}
        />
      )}
      <Stack.Screen
        name="MarketplaceBrowse"
        component={MarketplaceBrowseScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="About" 
        component={AboutScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Contact" 
        component={ContactScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="PiperKnowledge" 
        component={KnowledgeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Profile" 
        component={ProfileScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="UpdateProfile" 
        component={UpdateProfileScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="ForgotPassword" 
        component={ForgotPassword}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="ChangePassword" 
        component={ChangePassword}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Weather" 
        component={WeatherScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Pipebot" 
        component={PiperbotScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Macromapping" 
        component={MacromappingScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TestMap"
        component={TestMapScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="BoundingBoxTest"
        component={boundingBoxScreen}
        options={{ headerShown: false, contentStyle: { flex: 1 } }}
      />
      <Stack.Screen 
        name="LeafAnalysis" 
        component={analysisScreen}
        options={{ headerShown: false }}
      />
      {__DEV__ && (
        <Stack.Screen
          name="OnnxWasmPoc"
          component={OnnxWasmPocScreen}
          options={{ title: 'Local ML proof' }}
        />
      )}
      <Stack.Screen 
        name="BungaRipeness" 
        component={bungaScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Forum" 
        component={ForumScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Messenger" 
        component={MessengerScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="RecentActivities" 
        component={RecentActivitiesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

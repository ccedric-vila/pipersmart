// mobile/App.js
import React from 'react';
import { View } from 'react-native';
import AppNavigator from './src/Components/Navigation/AppNavigator';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-gesture-handler';
import { AppPreferencesProvider } from './src/context/AppPreferencesContext';

export default function App() {
  return (
    <AppPreferencesProvider>
      <SafeAreaProvider style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          <AppNavigator />
        </View>
      </SafeAreaProvider>
    </AppPreferencesProvider>
  );
}

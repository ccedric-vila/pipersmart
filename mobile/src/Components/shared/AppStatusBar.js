import React from 'react';
import { StatusBar as NativeStatusBar } from 'react-native';
import { useAppPreferences } from '../../context/AppPreferencesContext';

export default function AppStatusBar(props) {
  const { theme, colors } = useAppPreferences();
  return (
    <NativeStatusBar
      {...props}
      barStyle={theme === 'dark' ? 'light-content' : 'dark-content'}
      backgroundColor={colors.background}
    />
  );
}

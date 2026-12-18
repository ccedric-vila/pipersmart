import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { useAppPreferences } from '../../context/AppPreferencesContext';

const LIGHT_BACKGROUNDS = new Set([
  '#FFFFFF',
  '#F3F7F4',
  '#F8FAF7',
  '#F9FBFA',
  '#0E3B2E',
  '#1B4D3E',
]);

const AppSafeAreaView = React.forwardRef(({ style, ...props }, ref) => {
  const { theme, colors } = useAppPreferences();
  const flattened = StyleSheet.flatten(style) || {};
  const backgroundColor = theme === 'dark' && LIGHT_BACKGROUNDS.has(flattened.backgroundColor)
    ? colors.background
    : flattened.backgroundColor;

  return (
    <NativeSafeAreaView
      {...props}
      ref={ref}
      style={{ ...flattened, backgroundColor }}
    />
  );
});

export default AppSafeAreaView;

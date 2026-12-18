import React from 'react';
import { StyleSheet, TouchableOpacity as NativeTouchableOpacity } from 'react-native';
import { useAppPreferences } from '../../context/AppPreferencesContext';

const LIGHT_SURFACES = new Set([
  '#FFFFFF',
  '#F8FAF7',
  '#F9FBFA',
  '#FAFDFB',
  '#F9FCFA',
  '#F8FCFA',
]);
const ALT_SURFACES = new Set([
  '#EAF6F0',
  '#EAF4EF',
  '#EAF7F1',
  '#F4FAF6',
  '#EDF8F2',
  '#EEF6F2',
  '#F6FBF8',
  '#F8FBF9',
]);

const AppTouchableOpacity = React.forwardRef(({ style, ...props }, ref) => {
  const { theme, colors } = useAppPreferences();
  const flattened = StyleSheet.flatten(style) || {};
  let backgroundColor = flattened.backgroundColor;

  if (theme === 'dark') {
    if (LIGHT_SURFACES.has(backgroundColor)) backgroundColor = colors.surface;
    else if (ALT_SURFACES.has(backgroundColor)) backgroundColor = colors.surfaceAlt;
    else if (backgroundColor === '#F3F7F4') backgroundColor = colors.background;
  }

  return (
    <NativeTouchableOpacity
      {...props}
      ref={ref}
      style={{ ...flattened, backgroundColor }}
    />
  );
});

export default AppTouchableOpacity;

import React from 'react';
import { StyleSheet, TextInput as NativeTextInput } from 'react-native';
import { useAppPreferences } from '../../context/AppPreferencesContext';

const AppTextInput = React.forwardRef(({ style, placeholder, ...props }, ref) => {
  const { textScale, colors, theme, t } = useAppPreferences();
  const flattened = StyleSheet.flatten(style) || {};
  const baseFontSize = typeof flattened.fontSize === 'number' ? flattened.fontSize : 14;
  const baseLineHeight = flattened.lineHeight;
  const backgroundColor = theme === 'dark'
    ? ['#FFFFFF', '#F6FBF8', '#F8FBF9'].includes(flattened.backgroundColor)
      ? colors.surface
      : flattened.backgroundColor
    : flattened.backgroundColor;
  const textColor = theme === 'dark' && [
    '#0E3B2E',
    '#1B4D3E',
    '#173A2E',
    '#18392E',
    '#0D2818',
  ].includes(flattened.color)
    ? colors.text
    : flattened.color || colors.text;

  return (
    <NativeTextInput
      {...props}
      ref={ref}
      placeholder={placeholder ? t(placeholder) : placeholder}
      placeholderTextColor={props.placeholderTextColor || colors.muted}
      style={{
        ...flattened,
        color: textColor,
        backgroundColor,
        fontSize: baseFontSize * textScale,
        ...(typeof baseLineHeight === 'number' ? { lineHeight: baseLineHeight * textScale } : {}),
      }}
    />
  );
});

export default AppTextInput;

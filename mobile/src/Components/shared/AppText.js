import React from 'react';
import { StyleSheet, Text as NativeText } from 'react-native';
import { useAppPreferences } from '../../context/AppPreferencesContext';

const scaleTextStyle = (style, scale, colors) => {
  const flattened = StyleSheet.flatten(style) || {};
  const fontSize = typeof flattened.fontSize === 'number' ? flattened.fontSize : 14;
  const originalColor = flattened.color;
  const textColors = new Set([
    '#0E3B2E',
    '#1B4D3E',
    '#173F32',
    '#173A2E',
    '#18392E',
    '#0D2818',
    '#244B3B',
  ]);
  const mutedColors = new Set([
    '#5A6B63',
    '#718179',
    '#718078',
    '#5A7A73',
    '#789087',
    '#567369',
    '#5D786F',
    '#617169',
  ]);
  const nextStyle = {
    ...flattened,
    fontSize: fontSize * scale,
    color: !originalColor || textColors.has(originalColor)
      ? colors.text
      : mutedColors.has(originalColor) ? colors.muted : originalColor,
  };
  if (typeof flattened.lineHeight === 'number') {
    nextStyle.lineHeight = flattened.lineHeight * scale;
  }
  return nextStyle;
};

const translateChild = (child, translate) => {
  if (typeof child === 'string') return translate(child);
  if (Array.isArray(child)) return child.map((item) => translateChild(item, translate));
  if (React.isValidElement(child) && child.props.children) {
    return React.cloneElement(child, {
      children: translateChild(child.props.children, translate),
    });
  }
  return child;
};

const AppText = React.forwardRef(({ children, style, ...props }, ref) => {
  const { textScale, colors, t } = useAppPreferences();
  return (
    <NativeText
      {...props}
      ref={ref}
      style={scaleTextStyle(style, textScale, colors)}
    >
      {translateChild(children, t)}
    </NativeText>
  );
});

export default AppText;

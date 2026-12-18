import React from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import AppTextInput from './AppTextInput';
import { useAppPreferences } from '../../context/AppPreferencesContext';

const AuthAnimatedInput = React.forwardRef(({
  label,
  icon,
  focusAnim,
  value,
  error,
  validEmail,
  rightElement,
  containerStyle,
  inputStyle,
  ...inputProps
}, ref) => {
  const { colors, theme, textScale, t } = useAppPreferences();
  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [theme === 'dark' ? colors.border : '#E8F6F0', colors.accent],
  });
  const labelTranslate = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -25],
  });
  const labelScale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.85],
  });
  const labelColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.muted, colors.accent],
  });
  const activeColor = error ? '#FF6B6B' : validEmail ? '#27AE60' : null;

  return (
    <View style={[styles.inputContainer, containerStyle]}>
      <Animated.View style={[
        styles.inputWrapper,
        { backgroundColor: theme === 'dark' ? colors.surface : 'rgba(255,255,255,0.9)' },
        { borderColor: activeColor || borderColor },
      ]}>
        <Feather
          name={icon}
          size={20}
          color={activeColor || colors.muted}
          style={styles.icon}
        />
        <View style={styles.inputContent}>
          <Animated.Text style={[
            styles.floatingLabel,
            {
              transform: [{ translateY: labelTranslate }, { scale: labelScale }],
              color: activeColor || labelColor,
              fontSize: 14 * textScale,
            },
          ]}>
            {t(label)}
          </Animated.Text>
          <AppTextInput
            ref={ref}
            style={[styles.input, inputStyle, { color: colors.text }]}
            placeholder=""
            placeholderTextColor="transparent"
            onFocus={() => Animated.timing(focusAnim, {
              toValue: 1,
              duration: 300,
              useNativeDriver: false,
            }).start()}
            onBlur={() => {
              if (!value) {
                Animated.timing(focusAnim, {
                  toValue: 0,
                  duration: 300,
                  useNativeDriver: false,
                }).start();
              }
            }}
            value={value}
            {...inputProps}
          />
        </View>
        {rightElement}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  inputContainer: {
    marginBottom: 12,
    height: 56,
    justifyContent: 'center',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#DCE5E0',
    paddingHorizontal: 16,
    height: '100%',
    shadowColor: '#0D2818',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  icon: {
    marginRight: 12,
  },
  inputContent: {
    flex: 1,
  },
  floatingLabel: {
    position: 'absolute',
    left: 16,
    top: 18,
    fontSize: 14,
    fontWeight: '500',
  },
  input: {
    flex: 1,
    color: '#1B4D3E',
    fontSize: 16,
    height: '100%',
    marginTop: 8,
    paddingVertical: 0,
  },
});

export default AuthAnimatedInput;

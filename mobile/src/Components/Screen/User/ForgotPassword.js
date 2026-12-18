import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppTextInput from '../../shared/AppTextInput';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { getAuthErrorMessage, validateEmail, validatePassword } from '../../../utils/authValidation';
import { requestPasswordReset, resetPassword } from '../../../utils/authService';

export default function ForgotPassword({ navigation, route }) {
  const token = route?.params?.token;
  const isResetMode = Boolean(token);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    setErrorMessage('');

    if (!isResetMode) {
      if (!validateEmail(email)) {
        setErrorMessage('Enter a valid email address.');
        return;
      }
    } else {
      const passwordError = validatePassword(password);
      if (passwordError) {
        setErrorMessage(passwordError);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      if (isResetMode) {
        const response = await resetPassword(token, password);
        setResetComplete(true);
        Alert.alert('Password updated', response.data?.message || 'You can now sign in with your new password.');
      } else {
        await requestPasswordReset(email);
        setRequestSent(true);
      }
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(
        error,
        'Unable to complete your request. Check your connection and try again.'
      ));
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const renderPasswordInput = (label, value, onChangeText) => (
    <AppTextInput
      style={styles.input}
      placeholder={label}
      placeholderTextColor="#71847A"
      value={value}
      onChangeText={onChangeText}
      secureTextEntry
      autoCapitalize="none"
      autoCorrect={false}
      textContentType="newPassword"
      autoComplete="password-new"
      editable={!loading}
    />
  );

  return (
    <AppSafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppTouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Feather name="arrow-left" size={20} color="#1B4D3E" />
          </AppTouchableOpacity>

          <AppView style={styles.header}>
            <AppView style={styles.iconCircle}>
              <Feather name={isResetMode ? 'lock' : 'mail'} size={30} color="#27AE60" />
            </AppView>
            <AppText style={styles.title}>
              {resetComplete ? 'Password updated' : isResetMode ? 'Choose a new password' : 'Reset password'}
            </AppText>
            <AppText style={styles.subtitle}>
              {resetComplete
                ? 'Your password has been changed. Sign in with your new password.'
                : isResetMode
                  ? 'Create a strong password for your PiperSmart account.'
                  : requestSent
                    ? 'If an account matches that email, a reset link is on its way. Open it on this device to choose a new password.'
                    : 'Enter your account email and we will send a secure reset link.'}
            </AppText>
          </AppView>

          {!requestSent && !resetComplete && (
            <AppView style={styles.form}>
              {isResetMode ? (
                <>
                  {renderPasswordInput('New password', password, setPassword)}
                  {renderPasswordInput('Confirm new password', confirmPassword, setConfirmPassword)}
                  <AppText style={styles.hint}>
                    Use at least 8 characters with uppercase, lowercase, number, and special character.
                  </AppText>
                </>
              ) : (
                <AppTextInput
                  style={styles.input}
                  placeholder="Email address"
                  placeholderTextColor="#71847A"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  autoComplete="email"
                  editable={!loading}
                />
              )}

              {!!errorMessage && <AppText style={styles.error}>{errorMessage}</AppText>}

              <AppTouchableOpacity
                style={[styles.submitButton, loading && styles.disabledButton]}
                onPress={handleSubmit}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <AppText style={styles.submitText}>
                    {isResetMode ? 'Update password' : 'Send reset link'}
                  </AppText>
                )}
              </AppTouchableOpacity>
            </AppView>
          )}

          {(requestSent || resetComplete) && (
            <AppTouchableOpacity
              style={styles.submitButton}
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
            >
              <AppText style={styles.submitText}>Back to login</AppText>
            </AppTouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F0F9F4',
  },
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 20,
    zIndex: 1,
    padding: 10,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 40,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(39, 174, 96, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    color: '#1B4D3E',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    color: '#52866A',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  form: {
    gap: 14,
  },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#C9DDD0',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    color: '#1B4D3E',
    fontSize: 16,
  },
  hint: {
    color: '#64786D',
    fontSize: 13,
    lineHeight: 19,
  },
  error: {
    color: '#B42318',
    fontSize: 14,
  },
  submitButton: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: '#27AE60',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.65,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});

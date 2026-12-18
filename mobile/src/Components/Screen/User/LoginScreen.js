import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Alert,
  TouchableOpacity,
  Text,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Image,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authenticate } from '../../utils/helpers';
import { getAuthErrorMessage, validateEmail } from '../../../utils/authValidation';
import { login } from '../../../utils/authService';
import AnimatedInput from '../../shared/AuthAnimatedInput';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import styles from './LoginScreen.styles';

const { width } = Dimensions.get('window');
const logoImage = require('../../../../logowalangbg.png');


export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const submittingRef = useRef(false);

  // Animation values
  const emailFocusAnim = useRef(new Animated.Value(0)).current;
  const passwordFocusAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  const passwordInput = useRef(null);
  const emailInput = useRef(null);

  useEffect(() => {
    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.delay(2000),
      ])
    );
    shimmer.start();
    return () => shimmer.stop();
  }, []);

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, width],
  });

  const handleLogin = async () => {
    if (submittingRef.current) return;

    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing Information', 'Please enter both email and password');
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await login(email, password);
      await authenticate(res.data, () => {
        setTimeout(() => {
          Alert.alert(
            'Welcome Back! 🌿',
            'Login successful!',
            [
              {
                text: 'Continue',
                onPress: () => {
                  if (res.data.user?.role === 'admin') {
                    navigation.reset({ index: 0, routes: [{ name: 'AdminDashboard' }] });
                  } else {
                    navigation.reset({ index: 0, routes: [{ name: 'UserHome' }] });
                  }
                }
              }
            ]
          );
        }, 300);
      });

    } catch (error) {
      let errorTitle = 'Login Failed';
      let errorMessage = 'Something went wrong. Please try again.';
      let buttons = [{ text: 'OK' }];

      if (!error.response) {
        errorTitle = 'Network Error';
        errorMessage = 'Unable to connect to server. Please check your internet connection.';
        buttons = [{ text: 'Try Again' }];
      } else if (error.response?.status === 401) {
        errorTitle = 'Invalid Credentials';
        errorMessage = 'The email or password you entered is incorrect.';
      } else {
        errorMessage = getAuthErrorMessage(error, errorMessage);
      }

      Alert.alert(errorTitle, errorMessage, buttons);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <AppView style={styles.container}>
      {/* Solid green gradient background (no rotating photos) */}
      <LinearGradient
        colors={['#164B3B', '#0A241C']}
        start={{ x: 0.1, y: 0.0 }}
        end={{ x: 0.6, y: 1.0 }}
        style={styles.overlay}
        pointerEvents="none"
      />

      <AppSafeAreaView style={styles.formSafeArea}>
        {/* Login Form */}
        <Animated.View style={styles.formWrapper}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={24}
            style={{ flex: 1 }}
          >
            <ScrollView
              style={styles.formScrollView}
              contentContainerStyle={styles.formScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <AppView style={styles.brandHeader}>
                <Image source={logoImage} style={styles.brandLogo} resizeMode="contain" />
                <AppText style={styles.brandTitle}>PiperSmart</AppText>
                <AppText style={styles.brandTagline}>Precision pepper insights in your pocket</AppText>
              </AppView>

              <AppView style={styles.formCard}>
                {/* Form Header */}
                <AppView style={styles.formHeader}>
                  <AppText style={styles.formTitle}>Welcome Back</AppText>
                  <AppText style={styles.formSubtitle}>Sign in to your account</AppText>
                </AppView>

                {/* Form Inputs */}
                <AppView style={styles.formContainer}>
                  <AnimatedInput
                    containerStyle={styles.authInputContainer}
                    label="Email Address"
                    icon="mail"
                    focusAnim={emailFocusAnim}
                    value={email}
                    onChangeText={setEmail}
                    ref={emailInput}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordInput.current?.focus()}
                    textContentType="emailAddress"
                    autoComplete="email"
                  />

                  <AnimatedInput
                    containerStyle={styles.authInputContainer}
                    label="Password"
                    icon="lock"
                    focusAnim={passwordFocusAnim}
                    value={password}
                    onChangeText={setPassword}
                    ref={passwordInput}
                    secureTextEntry={!showPassword}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                    rightElement={
                      <AppTouchableOpacity
                        onPress={() => setShowPassword(!showPassword)}
                        style={styles.eyeButton}
                      >
                        <Feather
                          name={showPassword ? "eye-off" : "eye"}
                          size={20}
                          color="rgba(45, 45, 45, 0.7)"
                        />
                      </AppTouchableOpacity>
                    }
                    textContentType="password"
                    autoComplete="password"
                  />

                  <AppTouchableOpacity
                    onPress={() => navigation.navigate('ForgotPassword')}
                    style={styles.forgotLink}
                    disabled={loading}
                  >
                    <AppText style={styles.linkText}>Forgot Password?</AppText>
                  </AppTouchableOpacity>
                </AppView>

                {/* Sign In Button */}
                <AppView>
                  <AppTouchableOpacity
                    style={[styles.loginButton, loading && styles.buttonDisabled]}
                    onPress={handleLogin}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Animated.View
                      style={[
                        styles.shimmer,
                        { transform: [{ translateX: shimmerTranslate }] }
                      ]}
                    >
                      <LinearGradient
                        colors={['transparent', 'rgba(255,255,255,0.2)', 'transparent']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{ flex: 1 }}
                      />
                    </Animated.View>

                    {loading ? (
                      <AppView style={styles.loadingRow}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <AppText style={styles.loadingText}>Logging in...</AppText>
                      </AppView>
                    ) : (
                      <AppText style={styles.buttonText}>Sign In</AppText>
                    )}
                  </AppTouchableOpacity>
                </AppView>

                {/* Divider */}
                {/* <AppView style={styles.divider}>
                  <AppView style={styles.dividerLine} />
                  <AppText style={styles.dividerText}>or</AppText>
                  <AppView style={styles.dividerLine} />
                </AppView> */}

                {/* Social Login */}
                {/* <AppTouchableOpacity
                  style={styles.googleButton}
                  onPress={onGoogleButtonPress}
                  disabled={loading}
                >
                  <Feather name="chrome" size={20} color="#1B4D3E" />
                  <AppText style={styles.googleButtonText}>Continue with Google</AppText>
                </AppTouchableOpacity> */}

                {/* Sign Up Link */}
                <AppView style={styles.signupContainer}>
                  <AppText style={styles.signupText}>Don't have an account? </AppText>
                  <AppTouchableOpacity style={styles.signupButton} onPress={() => navigation.navigate('Register')}>
                    <AppText style={styles.signupLink}>Sign Up</AppText>
                  </AppTouchableOpacity>
                </AppView>
              </AppView>
            </ScrollView>
          </KeyboardAvoidingView>
        </Animated.View>
      </AppSafeAreaView>
    </AppView>
  );
}

// Custom Input Component with Animated Border - MOVED OUTSIDE


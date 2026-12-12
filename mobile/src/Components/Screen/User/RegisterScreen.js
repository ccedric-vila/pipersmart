import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Alert,
  TouchableOpacity,
  Text,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Image,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getAuthErrorMessage,
  getPasswordStrength,
  getRegistrationFieldError,
  validateEmail,
  validateRegistration,
} from '../../../utils/authValidation';
import { register } from '../../../utils/authService';
import AnimatedInput from '../../shared/AuthAnimatedInput';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import styles from './RegisterScreen.styles';

const { width } = Dimensions.get('window');
const logoImage = require('../../../../logowalangbg.png');
const legalDocuments = {
  terms: {
    title: 'Terms & Conditions',
    intro: 'Please review this summary before creating your PiperSmart account.',
    sections: [
      {
        title: 'Using PiperSmart',
        body: 'Provide accurate account information and keep your sign-in details secure. Use the app lawfully and do not impersonate others or misuse its community features.',
      },
      {
        title: 'Farmer and buyer accounts',
        body: 'Your selected account type controls which features are available. Keep any information you share in your profile, posts, messages, or future listings accurate and appropriate.',
      },
      {
        title: 'Analysis and farming information',
        body: 'Pepper leaf and bunga analysis, weather information, and farming guidance are informational aids and may be inaccurate or incomplete. Use your judgment and consult a qualified agricultural professional before making important crop-treatment or financial decisions.',
      },
      {
        title: 'Community and marketplace',
        body: 'You are responsible for content you post and for checking information shared by other users. When marketplace transactions become available, review item details and agree on payment and delivery arrangements carefully.',
      },
      {
        title: 'Changes and support',
        body: 'PiperSmart features and these terms may change as the service develops. Contact the PiperSmart team through the app if you have questions.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'This summary explains what information PiperSmart may use to provide its features.',
    sections: [
      {
        title: 'Information you provide',
        body: 'This may include your name, email, profile details, notes, messages, forum content, and images submitted for pepper analysis.',
      },
      {
        title: 'Location and app activity',
        body: 'If you grant location permission, the app may use your location for map or weather features. PiperSmart may also store your saved locations, analysis history, and other activity needed to provide app features.',
      },
      {
        title: 'How information is used',
        body: 'Information is used to operate your account, provide requested features, show your saved content and history, and maintain the service.',
      },
      {
        title: 'Service providers and sharing',
        body: 'Some features use external providers to store images, answer PiperBot questions, or provide map and weather information. Public forum content may be visible to other users; private messages are shared with their chat participants.',
      },
      {
        title: 'Your choices and questions',
        body: 'You can manage location permission in your device settings and update profile details in the app. Contact the PiperSmart team through the app with privacy questions or requests.',
      },
    ],
  },
};

export default function RegisterScreen({ navigation, route }) {
  const routeRole = route?.params?.role;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(
    routeRole === 'farmer' || routeRole === 'buyer' ? routeRole : null
  );
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [legalModal, setLegalModal] = useState(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const submittingRef = useRef(false);

  // Animation values
  const backgroundFloat = useRef(new Animated.Value(0)).current;
  const backgroundPulse = useRef(new Animated.Value(0)).current;


  // Animation Values
  const nameFocusAnim = useRef(new Animated.Value(0)).current;
  const emailFocusAnim = useRef(new Animated.Value(0)).current;
  const passwordFocusAnim = useRef(new Animated.Value(0)).current;
  const confirmPasswordFocusAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  const nameInput = useRef(null);
  const emailInput = useRef(null);
  const passwordInput = useRef(null);
  const confirmPasswordInput = useRef(null);

  useEffect(() => {
    setRole(routeRole === 'farmer' || routeRole === 'buyer' ? routeRole : null);
  }, [routeRole]);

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

  useEffect(() => {
    const floatAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(backgroundFloat, {
          toValue: 1,
          duration: 5200,
          useNativeDriver: true,
        }),
        Animated.timing(backgroundFloat, {
          toValue: 0,
          duration: 5200,
          useNativeDriver: true,
        }),
      ])
    );
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(backgroundPulse, {
          toValue: 1,
          duration: 3600,
          useNativeDriver: true,
        }),
        Animated.timing(backgroundPulse, {
          toValue: 0,
          duration: 3600,
          useNativeDriver: true,
        }),
      ])
    );

    floatAnimation.start();
    pulseAnimation.start();
    return () => {
      floatAnimation.stop();
      pulseAnimation.stop();
    };
  }, [backgroundFloat, backgroundPulse]);

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, width],
  });
  const activeLegalDocument = legalModal ? legalDocuments[legalModal] : null;

  const getPasswordStrengthColor = (strength) => {
    if (strength <= 1) return '#FF6B6B'; // Red - Weak
    if (strength <= 2) return '#FFA94D'; // Orange - Fair
    if (strength <= 3) return '#FFD93D'; // Yellow - Good
    if (strength <= 4) return '#6BCB77'; // Green - Strong
    return '#4D96FF'; // Blue - Very Strong
  };

  const getPasswordStrengthLabel = (strength) => {
    if (strength <= 1) return 'Weak';
    if (strength <= 2) return 'Fair';
    if (strength <= 3) return 'Good';
    if (strength <= 4) return 'Strong';
    return 'Very Strong';
  };

  const validateField = (field, value, passwordValue = password) => {
    const fieldError = getRegistrationFieldError(field, value, {
      password: passwordValue,
    });
    setFieldErrors((current) => {
      const next = { ...current };
      if (fieldError) next[field] = fieldError;
      else delete next[field];
      return next;
    });
  };

  const handleRegister = async () => {
    if (submittingRef.current) return;

    const newErrors = validateRegistration({ name, email, password, confirmPassword, role });
    setFieldErrors(newErrors);

    if (!agreedToTerms && Object.keys(newErrors).length === 0) {
      Alert.alert('Terms Required', 'Please agree to the Terms & Conditions');
      return;
    }
    if (Object.keys(newErrors).length > 0) {
      Alert.alert('Please fix the errors above');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await register({ name, email, password, role });
      Alert.alert(
        'Registration Successful',
        res.data?.message || 'Registration successful! You can now log in.',
        [
          {
            text: 'Go to Login',
            onPress: () => navigation.navigate('Login'),
          },
        ]
      );
    } catch (error) {
      let errorTitle = 'Registration Failed';
      let errorMessage = getAuthErrorMessage(error, 'Something went wrong. Please try again.');
      let buttons = [{ text: 'OK' }];

      if (!error.response) {
        errorTitle = 'Network Error';
        errorMessage = 'Unable to connect to server. Please check your internet connection.';
        buttons = [{ text: 'Try Again' }];
      } else if (error.response?.status === 409) {
        errorTitle = 'Email Already Exists';
        errorMessage = 'This email is already registered. Please use a different email or login.';
        buttons = [
          { text: 'Login', onPress: () => navigation.navigate('Login') },
          { text: 'Try Another Email', style: 'cancel' },
        ];
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      Alert.alert(errorTitle, errorMessage, buttons);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Solid green gradient background (no rotating photos) */}
      <LinearGradient
        colors={['#0E3B2E', '#087F5B']}
        start={{ x: 0.1, y: 0.0 }}
        end={{ x: 0.6, y: 1.0 }}
        style={styles.overlay}
      />
      <View pointerEvents="none" style={styles.backgroundDecor}>
        <Animated.View
          style={[
            styles.backgroundOrb,
            styles.backgroundOrbTop,
            {
              opacity: backgroundPulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.42, 0.8],
              }),
              transform: [
                {
                  translateY: backgroundFloat.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-18, 30],
                  }),
                },
                {
                  translateX: backgroundFloat.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, -16],
                  }),
                },
                {
                  scale: backgroundPulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.92, 1.12],
                  }),
                },
              ],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.backgroundOrb,
            styles.backgroundOrbBottom,
            {
              opacity: backgroundPulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.32, 0.64],
              }),
              transform: [
                {
                  translateX: backgroundFloat.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-22, 24],
                  }),
                },
                {
                  translateY: backgroundFloat.interpolate({
                    inputRange: [0, 1],
                    outputRange: [20, -14],
                  }),
                },
                {
                  scale: backgroundPulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1.08, 0.94],
                  }),
                },
              ],
            },
          ]}
        />
        <View style={[styles.backgroundRing, styles.backgroundRingTop]} />
        <View style={[styles.backgroundRing, styles.backgroundRingBottom]} />
      </View>

      <SafeAreaView style={styles.formSafeArea}>
        <View style={styles.formWrapper}>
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
              <View style={styles.formCard}>
                {/* Form Header */}
                <View style={styles.formHeader}>
                  <Image source={logoImage} style={styles.formLogo} resizeMode="contain" />
                  <Text style={styles.formTitle}>Create Account</Text>
                  <Text style={styles.formSubtitle}>Join PiperSmart Today</Text>
                </View>

                {/* Form Inputs */}
                <View style={styles.formContainer}>
                <Text style={styles.roleLabel}>I am registering as a</Text>
                <View style={styles.roleOptions}>
                  {[
                    { value: 'farmer', label: 'Farmer', description: 'Grow and sell pepper products', icon: 'feather' },
                    { value: 'buyer', label: 'Buyer', description: 'Discover pepper products', icon: 'shopping-bag' },
                  ].map((option) => {
                    const selected = role === option.value;
                    return (
                      <TouchableOpacity
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={[styles.roleOption, selected && styles.roleOptionSelected]}
                        onPress={() => {
                          setRole(option.value);
                          setFieldErrors((current) => {
                            const next = { ...current };
                            delete next.role;
                            return next;
                          });
                        }}
                        activeOpacity={0.8}
                      >
                        <View style={styles.roleOptionHeader}>
                          <Feather
                            name={option.icon}
                            size={20}
                            color={selected ? '#1B4D3E' : '#688078'}
                          />
                          <Feather
                            name={selected ? 'check-circle' : 'circle'}
                            size={18}
                            color={selected ? '#27AE60' : '#AABAB2'}
                          />
                        </View>
                        <View style={styles.roleOptionText}>
                          <Text style={[styles.roleOptionTitle, selected && styles.roleOptionTitleSelected]}>
                            {option.label}
                          </Text>
                          <Text style={styles.roleOptionDescription}>{option.description}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {fieldErrors.role && <Text style={styles.roleErrorText}>{fieldErrors.role}</Text>}

                <AnimatedInput
                  label="Full Name"
                  icon="user"
                  focusAnim={nameFocusAnim}
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    validateField('name', text);
                  }}
                  ref={nameInput}
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => emailInput.current?.focus()}
                  textContentType="name"
                  autoComplete="name"
                  error={fieldErrors.name}
                />
                {fieldErrors.name && <Text style={styles.errorText}>{fieldErrors.name}</Text>}

                <AnimatedInput
                  label="Email Address"
                  icon="mail"
                  focusAnim={emailFocusAnim}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    validateField('email', text);
                  }}
                  ref={emailInput}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInput.current?.focus()}
                  textContentType="emailAddress"
                  autoComplete="email"
                  error={fieldErrors.email}
                  validEmail={email && validateEmail(email)}
                />
                {fieldErrors.email && <Text style={styles.errorText}>{fieldErrors.email}</Text>}
                {email && validateEmail(email) && !fieldErrors.email && (
                  <Text style={styles.successText}>✓ Valid email</Text>
                )}

                <AnimatedInput
                  label="Password"
                  icon="lock"
                  focusAnim={passwordFocusAnim}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    validateField('password', text);
                    if (confirmPassword) validateField('confirmPassword', confirmPassword, text);
                  }}
                  ref={passwordInput}
                  secureTextEntry={!showPassword}
                  returnKeyType="next"
                  onSubmitEditing={() => confirmPasswordInput.current?.focus()}
                  rightElement={
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeButton}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      accessibilityHint="Toggles password visibility"
                      hitSlop={8}
                      activeOpacity={0.7}
                    >
                      <Feather 
                        name={showPassword ? "eye-off" : "eye"} 
                        size={19} 
                        color="#426F5B" 
                      />
                    </TouchableOpacity>
                  }
                  textContentType="newPassword"
                  autoComplete="password-new"
                  error={fieldErrors.password}
                />
                {fieldErrors.password && <Text style={styles.errorText}>{fieldErrors.password}</Text>}
                
                {/* Password Strength Indicator */}
                {password && (
                  <View style={styles.passwordStrengthContainer}>
                    <View style={styles.strengthBarContainer}>
                      <View 
                        style={[
                          styles.strengthBar,
                          { 
                            width: `${(getPasswordStrength(password) / 5) * 100}%`,
                            backgroundColor: getPasswordStrengthColor(getPasswordStrength(password))
                          }
                        ]} 
                      />
                    </View>
                    <Text style={[styles.strengthLabel, { color: getPasswordStrengthColor(getPasswordStrength(password)) }]}>
                      Strength: {getPasswordStrengthLabel(getPasswordStrength(password))}
                    </Text>

                    {/* Requirements Checklist */}
                    <View style={styles.requirementsContainer}>
                      <RequirementItem 
                        met={password.length >= 8} 
                        text="At least 8 characters" 
                      />
                      <RequirementItem 
                        met={/[a-z]/.test(password)} 
                        text="Lowercase letter (a-z)" 
                      />
                      <RequirementItem 
                        met={/[A-Z]/.test(password)} 
                        text="Uppercase letter (A-Z)" 
                      />
                      <RequirementItem 
                        met={/[0-9]/.test(password)} 
                        text="Number (0-9)" 
                      />
                      <RequirementItem 
                        met={/[^a-zA-Z0-9]/.test(password)} 
                        text="Special character (!@#$%)" 
                      />
                    </View>
                  </View>
                )}

                <AnimatedInput
                  label="Confirm Password"
                  icon="lock"
                  focusAnim={confirmPasswordFocusAnim}
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    validateField('confirmPassword', text);
                  }}
                  ref={confirmPasswordInput}
                  secureTextEntry={!showConfirmPassword}
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                  rightElement={
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={styles.eyeButton}
                      accessibilityRole="button"
                      accessibilityLabel={showConfirmPassword ? 'Hide password' : 'Show password'}
                      accessibilityHint="Toggles password visibility"
                      hitSlop={8}
                      activeOpacity={0.7}
                    >
                      <Feather 
                        name={showConfirmPassword ? "eye-off" : "eye"} 
                        size={19} 
                        color="#426F5B" 
                      />
                    </TouchableOpacity>
                  }
                  textContentType="newPassword"
                  autoComplete="password-new"
                  error={fieldErrors.confirmPassword}
                />
                {fieldErrors.confirmPassword && <Text style={styles.errorText}>{fieldErrors.confirmPassword}</Text>}
                {confirmPassword && password === confirmPassword && !fieldErrors.confirmPassword && (
                  <Text style={styles.successText}>✓ Passwords match</Text>
                )}

                {/* Terms & Conditions Checkbox */}
                <View style={styles.termsContainer}>
                  <TouchableOpacity
                    style={styles.checkbox}
                    onPress={() => setAgreedToTerms(!agreedToTerms)}
                  >
                    {agreedToTerms ? (
                      <Feather name="check-square" size={20} color="#27AE60" />
                    ) : (
                      <Feather name="square" size={20} color="#C8E6C9" />
                    )}
                  </TouchableOpacity>
                  <View style={styles.termsTextContainer}>
                    <Text style={styles.termsText}>I agree to the </Text>
                    <TouchableOpacity onPress={() => setLegalModal('terms')}>
                      <Text style={styles.termsLink}>Terms & Conditions</Text>
                    </TouchableOpacity>
                    <Text style={styles.termsText}> and </Text>
                    <TouchableOpacity onPress={() => setLegalModal('privacy')}>
                      <Text style={styles.termsLink}>Privacy Policy</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Register Button */}
              <View>
                <TouchableOpacity
                  style={[
                    styles.registerButton,
                    { opacity: agreedToTerms ? 1 : 0.6 }
                  ]}
                  onPress={handleRegister}
                  disabled={loading || !agreedToTerms}
                  activeOpacity={1}
                >
                  {/* Shimmer Effect */}
                  <Animated.View
                    style={[
                      styles.shimmer,
                      { transform: [{ translateX: shimmerTranslate }] }
                    ]}
                  >
                    <LinearGradient
                      colors={['transparent', 'rgba(255,255,255,0.3)', 'transparent']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{ flex: 1 }}
                    />
                  </Animated.View>

                  {loading ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.loadingText}>Creating account...</Text>
                    </View>
                  ) : (
                    <Text style={styles.buttonText}>Create Account</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Divider */}
              {/* <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View> */}

              {/* Social Login */}
              {/* <TouchableOpacity
                style={styles.googleButton}
                onPress={onGoogleButtonPress}
                disabled={loading}
              >
                <Feather name="chrome" size={20} color="#1B4D3E" />
                <Text style={styles.googleButtonText}>Continue with Google</Text>
              </TouchableOpacity> */}

              {/* Login Link */}
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account? </Text>
                <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate('Login')}>
                  <Text style={styles.loginLink}>Sign In</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
    <Modal
      visible={!!activeLegalDocument}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => setLegalModal(null)}
    >
      <View style={styles.legalOverlay}>
        <TouchableOpacity
          style={styles.legalBackdrop}
          activeOpacity={1}
          onPress={() => setLegalModal(null)}
          accessibilityLabel="Close legal information"
        />
        {activeLegalDocument && (
          <View style={styles.legalCard}>
            <View style={styles.legalHeader}>
              <View style={styles.legalTitleContainer}>
                <Text style={styles.legalEyebrow}>PIPERSMART</Text>
                <Text style={styles.legalTitle}>{activeLegalDocument.title}</Text>
              </View>
              <TouchableOpacity
                style={styles.legalCloseButton}
                onPress={() => setLegalModal(null)}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Feather name="x" size={20} color="#315B49" />
              </TouchableOpacity>
            </View>
            <Text style={styles.legalIntro}>{activeLegalDocument.intro}</Text>
            <ScrollView
              style={styles.legalScroll}
              contentContainerStyle={styles.legalSections}
              showsVerticalScrollIndicator
            >
              {activeLegalDocument.sections.map((section) => (
                <View key={section.title} style={styles.legalSection}>
                  <Text style={styles.legalSectionTitle}>{section.title}</Text>
                  <Text style={styles.legalSectionBody}>{section.body}</Text>
                </View>
              ))}
              <Text style={styles.legalDisclaimer}>
                This in-app summary is not a substitute for the complete policies approved by PiperSmart.
              </Text>
            </ScrollView>
            <TouchableOpacity
              style={styles.legalDoneButton}
              onPress={() => setLegalModal(null)}
              activeOpacity={0.85}
            >
              <Text style={styles.legalDoneText}>Close</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
    </View>
  );
}

// Custom Input Component with Animated Border - MOVED OUTSIDE COMPONENT TO PREVENT RE-RENDERS
// Requirement Item Component
const RequirementItem = ({ met, text }) => (
  <View style={styles.requirementItem}>
    <Feather 
      name={met ? 'check-circle' : 'circle'} 
      size={16} 
      color={met ? '#27AE60' : '#C8E6C9'}
      style={{ marginRight: 8 }}
    />
    <Text style={[styles.requirementText, { color: '#000000' }]}>
      {text}
    </Text>
  </View>
);



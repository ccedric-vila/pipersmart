import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getToken } from '../../utils/helpers';

const roles = {
  buyer: {
    label: 'Buyer',
    icon: 'shopping-bag',
    title: 'Find pepper products.',
    description: 'Discover pepper products and connect with the people who grow them.',
    features: [
      { title: 'Browse marketplace', icon: 'shopping-bag', screen: 'MarketplaceBrowse' },
      { title: 'Piper Knowledge', icon: 'book-open', screen: 'PiperKnowledge' },
      { title: 'Community', icon: 'users', screen: 'Forum' },
      { title: 'Messages', icon: 'message-circle', screen: 'Messenger' },
      { title: 'Weather', icon: 'cloud', screen: 'Weather' },
      { title: 'PiperBot', icon: 'cpu', screen: 'Pipebot' },
    ],
  },
  farmer: {
    label: 'Farmer',
    icon: 'feather',
    title: 'Grow healthier pepper.',
    description: 'Get practical tools to care for your crops and grow your farm.',
    features: [
      { title: 'Leaf disease check', icon: 'feather', screen: 'LeafAnalysis' },
      { title: 'Pepper ripeness', icon: 'circle', screen: 'BoundingBoxTest' },
      { title: 'Farm map', icon: 'map', screen: 'TestMap' },
      { title: 'Marketplace', icon: 'shopping-bag', screen: 'FarmerMarketplace' },
      { title: 'Piper Knowledge', icon: 'book-open', screen: 'PiperKnowledge' },
      { title: 'Community', icon: 'users', screen: 'Forum' },
    ],
  },
};

export default function LandingScreen({ navigation }) {
  const [selectedRole, setSelectedRole] = useState('buyer');
  const role = roles[selectedRole];

  const openFeature = async (feature) => {
    if (feature.screen === 'FarmerMarketplace' && !(await getToken())) {
      Alert.alert(
        'Farmer account required',
        'Please log in or create a farmer account to manage marketplace listings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Log in', onPress: () => navigation.navigate('Login') },
          { text: 'Create account', onPress: () => navigation.navigate('Register', { role: 'farmer' }) },
        ]
      );
      return;
    }

    navigation.navigate(feature.screen);
  };

  return (
    <AppSafeAreaView style={styles.safeArea}>
      <AppStatusBar barStyle="light-content" backgroundColor="#0E3B2E" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#0E3B2E', '#176B45']}
          style={styles.hero}
        >
          <AppView style={styles.brand}>
            <Image
              source={require('../../../../logowalangbg.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <AppView>
              <AppText style={styles.brandName}>PiperSmart</AppText>
              <AppText style={styles.brandSubtitle}>SMART PEPPER FARMING</AppText>
            </AppView>
          </AppView>
          <AppText style={styles.heroTitle}>A better way to grow and trade pepper.</AppText>
          <AppText style={styles.heroDescription}>
            Helpful tools and connections for every part of the pepper journey.
          </AppText>
        </LinearGradient>

        <AppView style={styles.content}>
          <AppView style={styles.roleCard}>
            <AppText style={styles.sectionTitle}>How will you use PiperSmart?</AppText>
            <AppText style={styles.sectionDescription}>
              Choose the option that best describes you.
            </AppText>

            <AppView style={styles.roleSwitch}>
              {Object.entries(roles).map(([value, option]) => {
                const selected = selectedRole === value;
                return (
                  <AppTouchableOpacity
                    key={value}
                    style={[styles.roleOption, selected && styles.roleOptionSelected]}
                    onPress={() => setSelectedRole(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.label}
                    activeOpacity={0.8}
                  >
                    <Feather
                      name={option.icon}
                      size={17}
                      color={selected ? '#FFFFFF' : '#557166'}
                    />
                    <AppText style={[styles.roleOptionText, selected && styles.roleOptionTextSelected]}>
                      {option.label}
                    </AppText>
                  </AppTouchableOpacity>
                );
              })}
            </AppView>

            <AppView style={styles.roleIntroduction}>
              <AppView style={styles.roleIcon}>
                <Feather name={role.icon} size={22} color="#176B45" />
              </AppView>
              <AppView style={styles.roleCopy}>
                <AppText style={styles.roleTitle}>{role.title}</AppText>
                <AppText style={styles.roleDescription}>{role.description}</AppText>
              </AppView>
            </AppView>

            <AppText style={styles.featuresTitle}>Features you can use</AppText>
            <AppView style={styles.featuresGrid}>
              {role.features.map((feature) => (
                <AppTouchableOpacity
                  key={feature.screen}
                  style={styles.featureCard}
                  onPress={() => openFeature(feature)}
                  accessibilityRole="button"
                  accessibilityLabel={feature.title}
                  activeOpacity={0.82}
                >
                  <AppView style={styles.featureIcon}>
                    <Feather name={feature.icon} size={19} color="#237A4B" />
                  </AppView>
                  <AppText style={styles.featureTitle}>{feature.title}</AppText>
                  <Feather
                    name="arrow-up-right"
                    size={15}
                    color="#789087"
                    style={styles.featureArrow}
                  />
                </AppTouchableOpacity>
              ))}
            </AppView>

            <AppTouchableOpacity
              style={styles.createAccountButton}
              onPress={() => navigation.navigate('Register', { role: selectedRole })}
              accessibilityRole="button"
              activeOpacity={0.85}
            >
              <AppText style={styles.createAccountText}>Create a {role.label.toLowerCase()} account</AppText>
              <Feather name="arrow-right" size={18} color="#FFFFFF" />
            </AppTouchableOpacity>

            <AppTouchableOpacity
              style={styles.loginButton}
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
              activeOpacity={0.75}
            >
              <AppText style={styles.loginText}>Already have an account? <AppText style={styles.loginLink}>Log in</AppText></AppText>
            </AppTouchableOpacity>
          </AppView>
          <AppText style={styles.footerText}>You can switch between Farmer and Buyer above.</AppText>
        </AppView>
      </ScrollView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F7F4',
  },
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 72,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  logo: {
    width: 48,
    height: 48,
    marginRight: 10,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  brandSubtitle: {
    color: '#CDE5D7',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 3,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '800',
    maxWidth: 340,
  },
  heroDescription: {
    color: '#D8E9DF',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
    maxWidth: 340,
  },
  content: {
    paddingHorizontal: 18,
    marginTop: -48,
    paddingBottom: 28,
  },
  roleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E1E9E4',
    shadowColor: '#123B2B',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  sectionTitle: {
    color: '#173F32',
    fontSize: 18,
    fontWeight: '800',
  },
  sectionDescription: {
    color: '#718179',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  roleSwitch: {
    flexDirection: 'row',
    backgroundColor: '#EFF4F0',
    borderRadius: 14,
    padding: 4,
    marginTop: 18,
  },
  roleOption: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    gap: 7,
  },
  roleOptionSelected: {
    backgroundColor: '#176B45',
  },
  roleOptionText: {
    color: '#557166',
    fontSize: 14,
    fontWeight: '700',
  },
  roleOptionTextSelected: {
    color: '#FFFFFF',
  },
  roleIntroduction: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 23,
  },
  roleIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF4EF',
    marginRight: 12,
  },
  roleCopy: {
    flex: 1,
  },
  roleTitle: {
    color: '#173F32',
    fontSize: 16,
    fontWeight: '800',
  },
  roleDescription: {
    color: '#718179',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  featuresTitle: {
    color: '#173F32',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 22,
    marginBottom: 11,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featureCard: {
    width: '48.5%',
    minHeight: 100,
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 14,
    padding: 11,
    marginBottom: 9,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF4EF',
    marginBottom: 8,
  },
  featureTitle: {
    color: '#173F32',
    fontSize: 12,
    fontWeight: '700',
    paddingRight: 13,
  },
  featureArrow: {
    position: 'absolute',
    right: 9,
    top: 10,
  },
  createAccountButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#176B45',
    borderRadius: 14,
    marginTop: 24,
    paddingHorizontal: 16,
  },
  createAccountText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    marginRight: 9,
  },
  loginButton: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  loginText: {
    color: '#718179',
    fontSize: 13,
  },
  loginLink: {
    color: '#176B45',
    fontWeight: '800',
  },
  footerText: {
    color: '#718179',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 14,
  },
});

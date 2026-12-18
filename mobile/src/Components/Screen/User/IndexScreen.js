import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ImageBackground,
  Dimensions,
  StatusBar,
  Animated,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import MobileHeader from '../../shared/MobileHeader';
import { logout, getUser } from '../../utils/helpers';

const { width } = Dimensions.get('window');

const detectionImage = require('../../../../picsbl/index1.jpg');

const bpImages = [
  require('../../../../picsbl/index2.png'),
  require('../../../../picsbl/index3.png'),
  require('../../../../picsbl/index4.png'),
];

export default function IndexScreen({ navigation }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [user, setUser] = useState(null);
  const drawerSlideAnim = React.useRef(new Animated.Value(-280)).current;

  // Pulse animation for FAB
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Carousel State
  const [currentSlide, setCurrentSlide] = useState(0);
  const carouselTimerRef = useRef(null);

  // Recent Activity Toggle
  const [showRecentActivity, setShowRecentActivity] = useState(false);

  const colors = {
    primary: '#0E3B2E',
    primaryDark: '#0A241C',
    primaryLight: '#EAF4EF',
    secondary: '#FFFFFF',
    background: '#F3F7F4', // Slightly darker for contrast
    text: '#0E3B2E',
    textLight: '#5A6B63',
    border: '#DDE7E1',
    accent: '#C9A227',
    warning: '#F2A93B',
    danger: '#E2554D',
    success: '#2BB673',
    cardBg: '#FFFFFF',
  };

  const slides = [
    {
      title: 'Black Pepper Disease Detection',
      description: 'Advanced AI-powered analysis for early disease detection',
      image: bpImages[0],
    },
    {
      title: 'Protect Your Crops',
      description: 'Identify diseases early and take preventive measures',
      image: bpImages[1],
    },
    {
      title: 'Smart Farming Solutions',
      description: 'Using machine learning for sustainable farming',
      image: bpImages[2],
    },
  ];

  useEffect(() => {
    const fetchUser = async () => {
      const userData = await getUser();
      setUser(userData);
    };
    fetchUser();

    // Start pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Start Carousel Timer
    resetCarouselTimer();
    return () => {
      if (carouselTimerRef.current) {
        clearInterval(carouselTimerRef.current);
      }
    };
  }, []);

  const resetCarouselTimer = () => {
    if (carouselTimerRef.current) {
      clearInterval(carouselTimerRef.current);
    }
    carouselTimerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
  };





  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: () => {
          logout(navigation);
        },
      },
    ]);
  };

  const closeDrawer = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: -280,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setDrawerOpen(false));
  };

  const openDrawer = () => {
    setDrawerOpen(true);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const handleNavigation = (screen) => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please log in to access this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Login', onPress: () => navigation.navigate('Login') }
        ]
      );
      return;
    }
    navigation.navigate(screen);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };



  return (
    <AppSafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <AppStatusBar barStyle="dark-content" backgroundColor={colors.primary} />

      <MobileHeader
        navigation={navigation}
        drawerOpen={drawerOpen}
        openDrawer={openDrawer}
        closeDrawer={closeDrawer}
        drawerSlideAnim={drawerSlideAnim}
        user={user}
        onLogout={handleLogout}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <AppView pointerEvents="none" style={styles.backgroundDecor}>
          <AppView style={styles.decorCircleA} />
          <AppView style={styles.decorCircleB} />
        </AppView>
        {/* Welcome Section */}
        <AppView style={styles.welcomeCard}>
          <AppView style={styles.welcomeSection}>
            <AppView style={styles.welcomeLeft}>
              <AppText style={styles.greetingText}>{getGreeting()},</AppText>
              <AppText style={styles.userNameText}>{user ? user.name.split(' ')[0] : 'Guest'}</AppText>
              <AppView style={styles.statusIndicator}>
                <AppView style={[styles.statusDot, { backgroundColor: colors.success }]} />
                <AppText style={styles.statusText}>System Online</AppText>
              </AppView>
            </AppView>
            <AppView style={styles.welcomeRight}>
              <AppText style={styles.dateText}>{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</AppText>
              <AppView style={styles.weatherBadge}>
                <Feather name="sun" size={20} color={colors.warning} />
                <AppText style={styles.weatherText}>28 C</AppText>
              </AppView>
            </AppView>
          </AppView>
        </AppView>
        {/* Image Slides / Carousel */}
        <AppView style={styles.carouselContainer}>
          <ImageBackground
            source={slides[currentSlide].image}
            style={styles.carouselSlide}
            resizeMode="cover"
            imageStyle={{ borderRadius: 16 }}
          >
            <LinearGradient
              colors={['rgba(14, 59, 46, 0.1)', 'rgba(14, 59, 46, 0.7)']}
              style={styles.carouselOverlay}
            />
            <AppView style={styles.carouselContent}>
              <AppText style={styles.carouselTitle}>{slides[currentSlide].title}</AppText>
              <AppText style={styles.carouselDescription}>{slides[currentSlide].description}</AppText>
            </AppView>
            {/* Carousel Indicators */}
            <AppView style={styles.indicatorsContainer}>
              {slides.map((_, index) => (
                <AppView
                  key={index}
                  style={[
                    styles.indicator,
                    currentSlide === index ? styles.activeIndicator : styles.inactiveIndicator
                  ]}
                />
              ))}
            </AppView>
          </ImageBackground>
        </AppView>

        {/* About PiperSmart Introduction Card */}
        <AppView style={styles.introCard}>
          <AppView style={styles.introHeader}>
            <AppView style={styles.introIcon}>
              <Feather name="shield" size={24} color={colors.primary} />
            </AppView>
            <AppText style={styles.introTitle}>About PiperSmart</AppText>
          </AppView>
          <AppText style={styles.introText}>
            Your advanced AI companion for black pepper farming. Detect diseases early, get expert advice, and manage your crops efficiently.
          </AppText>
        </AppView>

        <AppTouchableOpacity
          style={styles.testMapButton}
          onPress={() => navigation.navigate('TestMap')}
          activeOpacity={0.85}
        >
          <Feather name="map" size={18} color="#FFFFFF" />
          <AppText style={styles.testMapButtonText}>Open Test Map</AppText>
          <Feather name="arrow-right" size={16} color="#FFFFFF" />
        </AppTouchableOpacity>

        {/* Main Functions - Bento Grid Layout */}
        <AppView style={styles.bentoGrid}>
          {/* Main Action Card - Leaf Analysis */}
          <AppTouchableOpacity
            style={styles.mainCard}
            onPress={() => handleNavigation('LeafAnalysis')}
            activeOpacity={0.9}
          >
            <ImageBackground
              source={detectionImage}
              style={styles.mainCardBg}
              imageStyle={{ borderRadius: 24, opacity: 0.8 }}
            >
              <LinearGradient
                colors={['rgba(14, 59, 46, 0.2)', 'rgba(14, 59, 46, 0.75)']}
                style={styles.mainCardOverlay}
              />
              <AppView style={styles.mainCardContent}>
                <AppView style={styles.mainCardHeader}>
                  <AppView style={styles.iconCircle}>
                    <Feather name="camera" size={24} color={colors.primary} />
                  </AppView>
                  <AppView style={styles.liveBadge}>
                    <AppView style={styles.liveDot} />
                    <AppText style={styles.liveText}>AI READY</AppText>
                  </AppView>
                </AppView>
                <AppView>
                  <AppText style={styles.mainCardTitle}>Start Detection</AppText>
                  <AppText style={styles.mainCardSubtitle}>Scan peppercorns and leaves</AppText>
                </AppView>
              </AppView>
            </ImageBackground>
          </AppTouchableOpacity>

          {/* Secondary Features Grid */}
          <AppView style={styles.gridRow}>
            <AppTouchableOpacity
              style={[styles.gridCard, { backgroundColor: colors.cardBg }]}
              onPress={() => handleNavigation('PiperKnowledge')}
            >
              <AppView style={[styles.gridIcon, { backgroundColor: '#E3F2FD' }]}>
                <Feather name="book-open" size={24} color="#1565C0" />
              </AppView>
              <AppText style={styles.gridTitle}>Knowledge</AppText>
              <AppText style={styles.gridSubtitle}>Pepper guide</AppText>
            </AppTouchableOpacity>

            <AppTouchableOpacity
              style={[styles.gridCard, { backgroundColor: colors.cardBg }]}
              onPress={() => handleNavigation('Forum')}
            >
              <AppView style={[styles.gridIcon, { backgroundColor: '#FFF3E0' }]}>
                <Feather name="users" size={24} color="#EF6C00" />
              </AppView>
              <AppText style={styles.gridTitle}>Community</AppText>
              <AppText style={styles.gridSubtitle}>Ask experts</AppText>
            </AppTouchableOpacity>
          </AppView>

          <AppView style={styles.gridRow}>
            <AppTouchableOpacity
              style={[styles.gridCard, { backgroundColor: colors.cardBg }]}
              onPress={() => handleNavigation('TestMap')}
            >
              <AppView style={[styles.gridIcon, { backgroundColor: '#EAF4EF' }]}>
                <Feather name="map" size={24} color="#2E7D32" />
              </AppView>
              <AppText style={styles.gridTitle}>Farm Map</AppText>
              <AppText style={styles.gridSubtitle}>Track crops & weather</AppText>
            </AppTouchableOpacity>

            <AppTouchableOpacity
              style={[styles.gridCard, { backgroundColor: colors.cardBg }]}
              onPress={() => handleNavigation('Messenger')}
            >
              <AppView style={[styles.gridIcon, { backgroundColor: '#F3E5F5' }]}>
                <Feather name="message-circle" size={24} color="#7B1FA2" />
              </AppView>
              <AppText style={styles.gridTitle}>Messages</AppText>
              <AppText style={styles.gridSubtitle}>Chat & discuss</AppText>
            </AppTouchableOpacity>
          </AppView>

          {/* About & Contact Row (Public Access) */}
          <AppView style={styles.gridRow}>
             <AppTouchableOpacity
              style={[styles.smallCard, { backgroundColor: colors.cardBg }]}
              onPress={() => navigation.navigate('About')}
            >
              <Feather name="info" size={20} color={colors.textLight} />
              <AppText style={styles.smallCardText}>About</AppText>
            </AppTouchableOpacity>
             <AppTouchableOpacity
              style={[styles.smallCard, { backgroundColor: colors.cardBg }]}
              onPress={() => navigation.navigate('Contact')}
            >
              <Feather name="mail" size={20} color={colors.textLight} />
              <AppText style={styles.smallCardText}>Contact</AppText>
            </AppTouchableOpacity>
          </AppView>
        </AppView>

        {/* How It Works - Horizontal Scroll */}
        <AppView style={styles.section}>
          <AppText style={styles.sectionTitle}>How It Works</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stepsContainer}>
            <AppView style={styles.stepCard}>
              <AppView style={[styles.stepNumber, { backgroundColor: '#E3F2FD' }]}>
                <AppText style={[styles.stepNumberText, { color: '#1565C0' }]}>1</AppText>
              </AppView>
              <AppText style={styles.stepTitle}>Capture</AppText>
              <AppText style={styles.stepDesc}>Take a photo of the leaf</AppText>
            </AppView>
            <AppView style={styles.stepCard}>
              <AppView style={[styles.stepNumber, { backgroundColor: '#EAF4EF' }]}>
                <AppText style={[styles.stepNumberText, { color: '#2E7D32' }]}>2</AppText>
              </AppView>
              <AppText style={styles.stepTitle}>Upload</AppText>
              <AppText style={styles.stepDesc}>Submit to PiperSmart AI</AppText>
            </AppView>
            <AppView style={styles.stepCard}>
              <AppView style={[styles.stepNumber, { backgroundColor: '#FFF3E0' }]}>
                <AppText style={[styles.stepNumberText, { color: '#EF6C00' }]}>3</AppText>
              </AppView>
              <AppText style={styles.stepTitle}>Analyze</AppText>
              <AppText style={styles.stepDesc}>Get instant diagnosis</AppText>
            </AppView>
            <AppView style={styles.stepCard}>
              <AppView style={[styles.stepNumber, { backgroundColor: '#F3E5F5' }]}>
                <AppText style={[styles.stepNumberText, { color: '#7B1FA2' }]}>4</AppText>
              </AppView>
              <AppText style={styles.stepTitle}>Act</AppText>
              <AppText style={styles.stepDesc}>Follow expert advice</AppText>
            </AppView>
          </ScrollView>
        </AppView>

        {/* Recent Activity Section with Toggle */}
        <AppView style={styles.section}>
          <AppView style={styles.sectionHeader}>
            <AppText style={styles.sectionTitle}>Recent Activity</AppText>
            <AppTouchableOpacity onPress={() => setShowRecentActivity(!showRecentActivity)}>
              <Feather
                name={showRecentActivity ? 'chevron-up' : 'chevron-down'}
                size={24}
                color={colors.textLight}
              />
            </AppTouchableOpacity>
          </AppView>

          {/* Recent Activity Content - Toggled */}
          {showRecentActivity && (
            <AppView style={styles.emptyState}>
              <Feather name="activity" size={32} color={colors.border} />
              <AppText style={styles.emptyStateText}>No recent scans found</AppText>
              <AppTouchableOpacity
                style={styles.scanButtonSmall}
                onPress={() => navigation.navigate('Login')}
              >
                <AppText style={styles.scanButtonText}>Get Started</AppText>
              </AppTouchableOpacity>
            </AppView>
          )}
        </AppView>

        <AppView style={{ height: 80 }} />
      </ScrollView>

      {/* Floating Action Button - Camera */}
      <Animated.View style={[styles.fabContainer, { transform: [{ scale: pulseAnim }] }]}>
        <AppTouchableOpacity
          style={styles.fab}
          onPress={() => handleNavigation('LeafAnalysis')}
          activeOpacity={0.8}
        >
          <Feather name="camera" size={32} color="#FFFFFF" />
        </AppTouchableOpacity>
      </Animated.View>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  backgroundDecor: {
    position: 'absolute',
    top: -20,
    left: 0,
    right: 0,
    height: 220,
    overflow: 'hidden',
  },
  decorCircleA: {
    position: 'absolute',
    top: -60,
    left: -80,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(14, 59, 46, 0.08)',
  },
  decorCircleB: {
    position: 'absolute',
    top: -30,
    right: -70,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(43, 182, 115, 0.12)',
  },
  welcomeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    shadowColor: '#0E3B2E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  welcomeSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 4,
  },
  welcomeLeft: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  welcomeRight: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: 8,
  },
  greetingText: {
    fontSize: 16,
    color: '#5A6B63',
    fontWeight: '600',
  },
  userNameText: {
    fontSize: 28,
    color: '#0E3B2E',
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  weatherBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  weatherText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0E3B2E',
  },
  carouselContainer: {
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 24,
    elevation: 4,
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  carouselSlide: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  carouselOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
  },
  carouselContent: {
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 1,
  },
  carouselTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  carouselDescription: {
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 20,
    opacity: 0.9,
  },
  indicatorsContainer: {
    position: 'absolute',
    bottom: 16,
    flexDirection: 'row',
    gap: 8,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  activeIndicator: {
    backgroundColor: '#FFFFFF',
    width: 24,
  },
  inactiveIndicator: {
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(43, 182, 115, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    color: '#2BB673',
    fontWeight: '600',
  },
  dateText: {
    fontSize: 13,
    color: '#5A6B63',
    fontWeight: '500',
  },
  bentoGrid: {
    gap: 16,
    marginBottom: 32,
  },
  mainCard: {
    height: 200,
    borderRadius: 24,
    width: '100%',
    elevation: 4,
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  mainCardBg: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
  },
  mainCardOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 24,
  },
  mainCardContent: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  mainCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F7F4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF5252',
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  mainCardTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  mainCardSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '500',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 16,
  },
  gridCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    height: 140,
    elevation: 2,
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  gridIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  gridTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0E3B2E',
    marginBottom: 2,
  },
  gridSubtitle: {
    fontSize: 13,
    color: '#5A6B63',
  },
  smallCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
    elevation: 1,
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  smallCardText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5A6B63',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0E3B2E',
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2BB673',
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderStyle: 'dashed',
  },
  emptyStateText: {
    marginTop: 12,
    marginBottom: 16,
    color: '#5A6B63',
    fontSize: 14,
  },
  scanButtonSmall: {
    backgroundColor: '#0E3B2E',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  scanButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    zIndex: 999,
  },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#0E3B2E',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    borderWidth: 4,
    borderColor: '#F3F7F4', // Match bg color for "cutout" effect
  },
  introCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    elevation: 2,
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  testMapButton: {
    minHeight: 50,
    marginTop: -8,
    marginBottom: 24,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#0E3B2E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 3,
  },
  testMapButtonText: {
    flex: 1,
    marginLeft: 10,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  introHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  introIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0E3B2E',
  },
  introText: {
    fontSize: 14,
    color: '#5A6B63',
    lineHeight: 22,
  },
  stepsContainer: {
    gap: 12,
    paddingRight: 16,
  },
  stepCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    width: 140,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#0E3B2E',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stepNumberText: {
    fontSize: 14,
    fontWeight: '800',
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0E3B2E',
    marginBottom: 4,
  },
  stepDesc: {
    fontSize: 12,
    color: '#5A6B63',
    textAlign: 'center',
  },
});



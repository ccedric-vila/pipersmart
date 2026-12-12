import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import MobileHeader from '../../shared/MobileHeader';
import { getUser, logout } from '../../utils/helpers';
import { getWeatherData } from '../../../utils/weatherService';

const quickLinks = [
  { title: 'Farm Map', icon: 'map', screen: 'TestMap', color: '#2E7D32', tint: '#EAF4EF' },
  { title: 'Marketplace', icon: 'shopping-bag', screen: 'FarmerMarketplace', color: '#237A4B', tint: '#EAF4EF' },
  { title: 'Knowledge', icon: 'book-open', screen: 'PiperKnowledge', color: '#1565C0', tint: '#E3F2FD' },
  { title: 'Community', icon: 'users', screen: 'Forum', color: '#EF6C00', tint: '#FFF3E0' },
];

export default function HomeScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [weather, setWeather] = useState(null);
  const [weatherLocation, setWeatherLocation] = useState(null);
  const [weatherMessage, setWeatherMessage] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [locationSettingsRequired, setLocationSettingsRequired] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;
  const weatherRequestId = useRef(0);
  const isMounted = useRef(false);

  const fetchWeather = useCallback(async () => {
    const requestId = ++weatherRequestId.current;
    setWeatherLoading(true);
    setWeather(null);
    setWeatherLocation(null);
    setWeatherMessage(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        if (isMounted.current && requestId === weatherRequestId.current) {
          setLocationSettingsRequired(!permission.canAskAgain);
          setWeatherMessage(
            permission.canAskAgain
              ? 'Allow location access to see local weather.'
              : 'Enable location access in app settings.'
          );
        }
        return;
      }

      if (!isMounted.current || requestId !== weatherRequestId.current) return;
      setLocationSettingsRequired(false);
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const coordinates = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      const currentWeather = await getWeatherData(coordinates.latitude, coordinates.longitude);
      if (!isMounted.current || requestId !== weatherRequestId.current) return;

      setWeather(currentWeather);
      try {
        const [place] = await Location.reverseGeocodeAsync(coordinates);
        const placeName = place?.city || place?.district || place?.subregion || place?.region;
        if (isMounted.current && requestId === weatherRequestId.current) {
          setWeatherLocation(placeName || 'Your location');
        }
      } catch (error) {
        console.warn('Could not resolve farmer weather location name:', error);
        if (isMounted.current && requestId === weatherRequestId.current) {
          setWeatherLocation('Your location');
        }
      }
    } catch (error) {
      console.warn('Could not load farmer dashboard weather:', error);
      if (isMounted.current && requestId === weatherRequestId.current) {
        setWeatherMessage('Could not get your location. Check location services and try again.');
      }
    } finally {
      if (isMounted.current && requestId === weatherRequestId.current) {
        setWeatherLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    getUser().then((userData) => {
      if (active) setUser(userData);
    });

    isMounted.current = true;
    fetchWeather();
    return () => {
      active = false;
      isMounted.current = false;
      weatherRequestId.current += 1;
    };
  }, [fetchWeather]);

  const openDrawer = () => {
    setDrawerOpen(true);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const closeDrawer = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: -280,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setDrawerOpen(false));
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout(navigation) },
    ]);
  };

  const handleNavigation = (screen) => {
    if (!user) {
      Alert.alert('Login Required', 'Please log in to access this feature.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => navigation.navigate('Login') },
      ]);
      return;
    }
    navigation.navigate(screen);
  };

  const handleWeatherPress = async () => {
    if (locationSettingsRequired) {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          await Linking.openSettings();
          return;
        }
      } catch (error) {
        console.warn('Could not open location settings:', error);
        return;
      }
    }
    fetchWeather();
  };

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#0E3B2E" />
      <MobileHeader
        navigation={navigation}
        drawerOpen={drawerOpen}
        openDrawer={openDrawer}
        closeDrawer={closeDrawer}
        drawerSlideAnim={drawerSlideAnim}
        user={user}
        onLogout={handleLogout}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.greetingRow}>
          <View style={styles.greeting}>
            <Text style={styles.eyebrow}>FARMER</Text>
            <Text style={styles.title}>
              {greeting}{user?.name ? `, ${user.name.trim().split(/\s+/)[0]}` : ''}
            </Text>
            <Text style={styles.subtitle}>Your farm, at a glance.</Text>
          </View>
          <TouchableOpacity
            style={styles.weatherCard}
            onPress={handleWeatherPress}
            accessibilityRole="button"
            accessibilityLabel="Refresh weather for your location"
            activeOpacity={0.8}
          >
            <View style={styles.weatherTopRow}>
              <Feather name="cloud" size={17} color="#237A4B" />
              {weatherLoading ? (
                <ActivityIndicator size="small" color="#237A4B" />
              ) : (
                <Text style={styles.weatherTemperature}>
                  {weather ? `${weather.temp}°C` : '--'}
                </Text>
              )}
            </View>
            <Text style={styles.weatherCondition} numberOfLines={1}>
              {weather?.isFallback ? 'Saved forecast' : weather?.condition || weatherMessage || 'Tap to retry'}
            </Text>
            <Text style={styles.weatherLocation} numberOfLines={1}>
              {weatherLocation || (weatherLoading ? 'Locating...' : 'Your location')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Crop analysis</Text>
          <Text style={styles.sectionSubtitle}>Choose what you want to check</Text>
        </View>

        <View style={styles.analysisGrid}>
          <TouchableOpacity
            style={[styles.analysisCard, styles.bungaCard]}
            onPress={() => handleNavigation('BoundingBoxTest')}
            accessibilityRole="button"
            accessibilityLabel="Analyze peppercorn ripeness"
            activeOpacity={0.86}
          >
            <View style={styles.analysisIcon}>
              <Image
                source={require('../../../../bungalogo.png')}
                style={styles.bungaLogo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.analysisTitle}>Peppercorn Analysis</Text>
            <Text style={styles.analysisDescription}>Check peppercorn maturity</Text>
            <Feather name="arrow-up-right" size={18} color="#FFFFFF" style={styles.analysisArrow} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.analysisCard, styles.leafCard]}
            onPress={() => handleNavigation('LeafAnalysis')}
            accessibilityRole="button"
            accessibilityLabel="Analyze a pepper leaf for disease"
            activeOpacity={0.86}
          >
            <View style={styles.analysisIcon}>
              <Feather name="feather" size={25} color="#FFFFFF" />
            </View>
            <Text style={styles.analysisTitle}>Leaf Disease</Text>
            <Text style={styles.analysisDescription}>Check a leaf for signs of disease</Text>
            <Feather name="arrow-up-right" size={18} color="#FFFFFF" style={styles.analysisArrow} />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick access</Text>
        </View>

        <View style={styles.quickGrid}>
          {quickLinks.map((item) => (
            <TouchableOpacity
              key={`${item.screen}-${item.title}`}
              style={styles.quickCard}
              onPress={() => handleNavigation(item.screen)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              activeOpacity={0.82}
            >
              <View style={[styles.quickIcon, { backgroundColor: item.tint }]}>
                <Feather name={item.icon} size={21} color={item.color} />
              </View>
              <Text style={styles.quickTitle}>{item.title}</Text>
              <Feather name="chevron-right" size={16} color="#789087" style={styles.quickArrow} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F7F4',
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 32,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 26,
  },
  greeting: {
    flex: 1,
    marginRight: 10,
  },
  eyebrow: {
    color: '#5E796B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 5,
  },
  title: {
    color: '#0E3B2E',
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    color: '#718179',
    fontSize: 12,
  },
  weatherCard: {
    width: 124,
    minHeight: 76,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  weatherTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  weatherTemperature: {
    color: '#0E3B2E',
    fontSize: 16,
    fontWeight: '800',
  },
  weatherCondition: {
    color: '#718179',
    fontSize: 10,
  },
  weatherLocation: {
    color: '#237A4B',
    fontSize: 9,
    marginTop: 2,
  },
  sectionHeader: {
    marginBottom: 11,
  },
  sectionTitle: {
    color: '#0E3B2E',
    fontSize: 17,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: '#718179',
    fontSize: 12,
    marginTop: 3,
  },
  analysisGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  analysisCard: {
    width: '48.5%',
    minHeight: 176,
    borderRadius: 18,
    padding: 15,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  leafCard: {
    backgroundColor: '#176B45',
  },
  bungaCard: {
    backgroundColor: '#A96A17',
  },
  analysisIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  bungaLogo: {
    width: 36,
    height: 36,
  },
  analysisTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 5,
  },
  analysisDescription: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 11,
    lineHeight: 16,
    paddingRight: 4,
  },
  analysisArrow: {
    position: 'absolute',
    right: 13,
    top: 13,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickCard: {
    width: '48.5%',
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E1E9E4',
    padding: 12,
    marginBottom: 10,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  quickTitle: {
    flex: 1,
    color: '#173F32',
    fontSize: 12,
    fontWeight: '800',
  },
  quickArrow: {
    marginLeft: 2,
  },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  ActivityIndicator,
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

const features = [
  { title: 'Piper Knowledge', icon: 'book-open', screen: 'PiperKnowledge', color: '#1565C0', tint: '#E3F2FD' },
  { title: 'Community Forum', icon: 'users', screen: 'Forum', color: '#EF6C00', tint: '#FFF3E0' },
  { title: 'Farm Map', icon: 'map', screen: 'TestMap', color: '#2E7D32', tint: '#EAF4EF' },
  { title: 'Messages', icon: 'message-circle', screen: 'Messenger', color: '#7B1FA2', tint: '#F3E5F5' },
  { title: 'Weather', icon: 'cloud', screen: 'Weather', color: '#0277BD', tint: '#E1F5FE' },
  { title: 'PiperBot', icon: 'cpu', screen: 'Pipebot', color: '#00897B', tint: '#E0F2F1' },
];

export default function BuyerDashboardScreen({ navigation }) {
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

  const fetchDashboardWeather = useCallback(async () => {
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
              : 'Enable location access in your app settings.'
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
        console.warn('Could not resolve buyer weather location name:', error);
        if (isMounted.current && requestId === weatherRequestId.current) {
          setWeatherLocation('Your location');
        }
      }
    } catch (error) {
      console.warn('Could not load buyer dashboard weather:', error);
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
    getUser().then(setUser);

    isMounted.current = true;
    fetchDashboardWeather();
    return () => {
      isMounted.current = false;
      weatherRequestId.current += 1;
    };
  }, [fetchDashboardWeather]);

  const handleWeatherPress = async () => {
    if (locationSettingsRequired) {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          await Linking.openSettings();
          return;
        }
      } catch (error) {
        console.warn('Could not check or open location settings:', error);
        return;
      }
    }

    fetchDashboardWeather();
  };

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
            <Text style={styles.eyebrow}>BUYER</Text>
            <Text style={styles.title}>
              Welcome{user?.name ? `, ${user.name.trim().split(/\s+/)[0]}` : ''}
            </Text>
            <Text style={styles.subtitle}>What would you like to explore today?</Text>
          </View>
          <TouchableOpacity
            style={styles.weatherSummary}
            onPress={handleWeatherPress}
            accessibilityRole="button"
            accessibilityLabel={locationSettingsRequired ? 'Open app settings to enable location' : 'Get weather for your location'}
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
              {weather?.isFallback ? 'Saved forecast' : weather?.condition || weatherMessage || 'Tap to get local weather'}
            </Text>
            <Text style={styles.weatherLocation} numberOfLines={1}>
              {weatherLocation || (weatherLoading ? 'Locating...' : 'Your location')}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.marketplaceCard}
          onPress={() => navigation.navigate('MarketplaceBrowse')}
          accessibilityRole="button"
          accessibilityLabel="Browse the PiperSmart Marketplace"
          activeOpacity={0.82}
        >
          <View style={styles.marketplaceIcon}>
            <Feather name="shopping-cart" size={23} color="#FFFFFF" />
          </View>
          <View style={styles.marketplaceText}>
            <Text style={styles.marketplaceTitle}>Browse Marketplace</Text>
            <Text style={styles.marketplaceSubtitle}>
              Pepper, seedlings, and farming supplies
            </Text>
          </View>
          <Feather name="arrow-right" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick access</Text>
        </View>

        <View style={styles.featureGrid}>
          {features.map((feature) => (
            <TouchableOpacity
              key={feature.screen}
              style={styles.featureCard}
              onPress={() => navigation.navigate(feature.screen)}
              accessibilityRole="button"
              accessibilityLabel={feature.title}
              activeOpacity={0.82}
            >
              <View style={[styles.featureIcon, { backgroundColor: feature.tint }]}>
                <Feather name={feature.icon} size={22} color={feature.color} />
              </View>
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Feather name="chevron-right" size={16} color="#789087" style={styles.featureArrow} />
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
    marginBottom: 20,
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
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    color: '#718179',
    fontSize: 13,
  },
  weatherSummary: {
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
  marketplaceCard: {
    minHeight: 108,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E3B2E',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 17,
    marginBottom: 24,
  },
  marketplaceIcon: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  marketplaceText: {
    flex: 1,
  },
  marketplaceTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 5,
  },
  marketplaceSubtitle: {
    color: '#D8E9E0',
    fontSize: 12,
    lineHeight: 17,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitle: {
    color: '#0E3B2E',
    fontSize: 17,
    fontWeight: '800',
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featureCard: {
    width: '48.5%',
    minHeight: 108,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E1E9E4',
    padding: 12,
    marginBottom: 10,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  featureTitle: {
    color: '#173F32',
    fontSize: 13,
    fontWeight: '800',
  },
  featureArrow: {
    position: 'absolute',
    right: 10,
    bottom: 12,
  },
});

import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useEffect, useState, useRef } from 'react';
import { Image, ActivityIndicator, ScrollView, StyleSheet, Animated } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { getUser, getToken } from '../../utils/helpers';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import MobileHeader from '../../shared/MobileHeader';

export default function ProfileScreen({ navigation, route }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;

  useEffect(() => {
    const fetchProfile = async () => {
      setProfileError('');
      try {
        const token = await getToken();
        if (!token) {
          navigation.replace('Login');
          return;
        }

        const storedUser = await getUser();

        // If coming from UpdateProfileScreen with updated user
        if (route.params?.updatedUser) {
          setUser(route.params.updatedUser);
        } else {
          const res = await axios.get(`${BACKEND_URL}/api/v1/users/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setUser(res.data.user || storedUser);
        }
      } catch (error) {
        console.error('Fetch profile error:', error.response?.data || error.message);
        setProfileError('We could not load your profile. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [route.params?.updatedUser, retryCount]);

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

  if (loading)
    return (
      <AppSafeAreaView style={styles.statusScreen}>
        <MobileHeader navigation={navigation} drawerOpen={drawerOpen} openDrawer={openDrawer} closeDrawer={closeDrawer} drawerSlideAnim={drawerSlideAnim} user={user} />
        <AppView style={styles.statusState}>
          <ActivityIndicator size="large" color="#1B4D3E" />
          <AppText style={styles.statusMessage}>Loading your profile...</AppText>
        </AppView>
      </AppSafeAreaView>
    );

  if (!user) {
    return (
      <AppSafeAreaView style={styles.statusScreen}>
        <MobileHeader navigation={navigation} drawerOpen={drawerOpen} openDrawer={openDrawer} closeDrawer={closeDrawer} drawerSlideAnim={drawerSlideAnim} user={user} />
        <AppView style={styles.statusState}>
          <MaterialCommunityIcons name="account-alert-outline" size={48} color="#5A7A73" />
          <AppText style={styles.statusTitle}>Profile unavailable</AppText>
          <AppText style={styles.statusMessage}>
            {profileError || 'We could not load your profile. Please try again.'}
          </AppText>
          <AppTouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setLoading(true);
              setRetryCount((count) => count + 1);
            }}
            accessibilityRole="button"
          >
            <AppText style={styles.retryButtonText}>Try again</AppText>
          </AppTouchableOpacity>
        </AppView>
      </AppSafeAreaView>
    );
  }

  const address = user.address || {};
  const fullAddress = [
    address.street,
    address.barangay,
    address.city,
    address.province,
    address.region,
    address.zipcode,
  ]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part) => part.trim())
    .join(', ');
  const addressRows = [
    { label: 'Region', value: address.region },
    { label: 'Province', value: address.province },
    { label: 'City / Municipality', value: address.city },
    { label: 'Barangay', value: address.barangay },
    { label: 'Street', value: address.street },
    { label: 'Zip code', value: address.zipcode },
  ].filter((row) => row.value);

  return (
    <AppSafeAreaView style={{ flex: 1, backgroundColor: '#F8FAF7' }}>
      <AppStatusBar barStyle="dark-content" backgroundColor="#1B4D3E" />
      <MobileHeader navigation={navigation} drawerOpen={drawerOpen} openDrawer={openDrawer} closeDrawer={closeDrawer} drawerSlideAnim={drawerSlideAnim} user={user} />
      <ScrollView contentContainerStyle={styles.container}>
      {/* Header */}
      <AppView style={styles.header}>
        <AppText style={styles.profileTitle}>Your profile</AppText>
        <Image
          source={{ uri: user?.avatar?.url || 'https://via.placeholder.com/150' }}
          style={styles.avatar}
        />
        <AppText style={styles.userName}>{user?.name || 'User'}</AppText>
        <AppText style={styles.userEmail}>{user?.email || '-'}</AppText>
      </AppView>

      {/* Info Section */}
      <AppView style={styles.section}>
        <AppText style={styles.sectionTitle}>Contact details</AppText>
        {user.contact ? (
          <AppView style={styles.infoRow}>
            <AppText style={styles.label}>Contact number</AppText>
            <AppText style={styles.value}>{user.contact}</AppText>
          </AppView>
        ) : (
          <AppText style={styles.sectionHint}>No contact number added yet. Tap Edit profile to add one.</AppText>
        )}
      </AppView>

      {/* Address Section */}
      <AppView style={styles.section}>
        <AppText style={styles.sectionTitle}>Address</AppText>
        {addressRows.length > 0 ? (
          <>
            <AppView style={styles.fullAddressSummary}>
              <AppText style={styles.fullAddressLabel}>Full address</AppText>
              <AppText style={styles.fullAddressValue}>{fullAddress}</AppText>
            </AppView>
            {addressRows.map((row) => (
              <AppView key={row.label} style={styles.infoRow}>
                <AppText style={styles.label}>{row.label}</AppText>
                <AppText style={styles.value}>{row.value}</AppText>
              </AppView>
            ))}
          </>
        ) : (
          <AppText style={styles.sectionHint}>No address added yet. Tap Edit profile to add one.</AppText>
        )}
      </AppView>

      {/* Buttons */}
      <AppView style={styles.buttonContainer}>
        <AppTouchableOpacity
          style={[styles.button, styles.updateButton]}
          onPress={() => navigation.navigate('UpdateProfile', { user })}
          accessibilityRole="button"
        >
          <Feather name="edit-2" size={17} color="#FFFFFF" />
          <AppText style={styles.buttonText}>Edit profile</AppText>
        </AppTouchableOpacity>
      </AppView>
      </ScrollView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#F8FAF7',
    paddingBottom: 30,
  },
  statusScreen: {
    flex: 1,
    backgroundColor: '#F8FAF7',
  },
  statusState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1B4D3E',
    marginTop: 14,
  },
  statusMessage: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5A7A73',
    textAlign: 'center',
    marginTop: 8,
  },
  retryButton: {
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#1B4D3E',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    backgroundColor: '#1B4D3E',
    marginBottom: 20,
  },
  profileTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 18,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 15,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  userName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  section: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: '#D4E5DD',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1B4D3E',
    marginBottom: 12,
  },
  fullAddressSummary: {
    backgroundColor: '#F1F6F3',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  fullAddressLabel: {
    color: '#5A7A73',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 5,
  },
  fullAddressValue: {
    color: '#1B4D3E',
    fontSize: 14,
    lineHeight: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  sectionHint: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5A7A73',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
    flex: 1,
  },
  value: {
    fontSize: 13,
    color: '#1B4D3E',
    flex: 1,
    textAlign: 'right',
  },
  buttonContainer: {
    marginHorizontal: 20,
    gap: 10,
  },
  button: {
    minHeight: 50,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateButton: {
    backgroundColor: '#1B4D3E',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

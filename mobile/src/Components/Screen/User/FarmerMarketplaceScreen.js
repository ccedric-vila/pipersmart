import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { useFocusEffect } from '@react-navigation/native';
import MobileHeader from '../../shared/MobileHeader';
import { getToken, getUser, logout } from '../../utils/helpers';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppTextInput from '../../shared/AppTextInput';
import { useAppPreferences } from '../../../context/AppPreferencesContext';

const categoryOptions = [
  { value: 'black-pepper', label: 'Pepper' },
  { value: 'peppercorn', label: 'Peppercorns' },
  { value: 'farming-supplies', label: 'Supplies' },
  { value: 'equipment', label: 'Tools' },
  { value: 'services', label: 'Services' },
  { value: 'other', label: 'Other' },
];

const priceUnitOptionsByCategory = {
  'black-pepper': ['kg'],
  peppercorn: ['kg'],
  'farming-supplies': ['pcs'],
  equipment: ['pcs'],
  services: ['hour', 'day'],
  other: ['kg', 'pcs'],
};

const priceUnitLabels = {
  kg: 'Per kg',
  pcs: 'Per item',
  hour: 'Per hour',
  day: 'Per day',
};

const statusOptions = [
  { value: 'available', label: 'For sale', color: '#237A4B' },
  { value: 'sold', label: 'Sold', color: '#A26813' },
  { value: 'inactive', label: 'Pause listing', color: '#69766F' },
];

const emptyForm = {
  title: '',
  description: '',
  category: 'black-pepper',
  price: '',
  priceUnit: 'kg',
  quantity: '',
  location: '',
};

const categoryLabel = (category) => (
  category === 'seedlings'
    ? 'Peppercorn'
    : categoryOptions.find((option) => option.value === category)?.label || 'Other'
);

const getProfileAddress = (address) => (
  [
    address?.street,
    address?.barangay,
    address?.city,
    address?.province,
    address?.region,
    address?.zipcode,
  ]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(', ')
);

const listingImages = (listing) => (
  Array.isArray(listing.images) && listing.images.length
    ? listing.images
    : listing.image?.url
      ? [listing.image]
      : []
);

export default function FarmerMarketplaceScreen({ navigation }) {
  const { colors, theme } = useAppPreferences();
  const [user, setUser] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [listings, setListings] = useState([]);
  const [marketplaceChats, setMarketplaceChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMarketplaceChats, setLoadingMarketplaceChats] = useState(true);
  const [marketplaceChatsError, setMarketplaceChatsError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [filter, setFilter] = useState('all');
  const [formVisible, setFormVisible] = useState(false);
  const [editingListing, setEditingListing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [newImages, setNewImages] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;
  const hasLoadedMarketplaceChats = useRef(false);

  const loadListings = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error('Please sign in again to manage your listings.');
      }
      const response = await axios.get(`${BACKEND_URL}/api/v1/marketplace/my-listings`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      });
      setListings(response.data.listings || []);
    } catch (error) {
      console.error('Could not load farmer listings:', error.response?.data || error.message);
      Alert.alert('Marketplace unavailable', error.response?.data?.message || error.message || 'Could not load your listings.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMarketplaceChats = useCallback(async () => {
    if (!hasLoadedMarketplaceChats.current) {
      setLoadingMarketplaceChats(true);
    }
    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in again to load product messages.');
      const response = await axios.get(`${BACKEND_URL}/api/v1/chat/all`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      });
      if (!Array.isArray(response.data?.data)) {
        throw new Error('The marketplace conversations could not be loaded.');
      }
      const chats = response.data.data
        .filter((chat) => chat.marketplaceContact && Array.isArray(chat.participants))
        .map((chat) => ({
          ...chat,
          friend: chat.participants[1],
        }));
      setMarketplaceChats(chats);
      setMarketplaceChatsError('');
    } catch (error) {
      console.error('Could not load farmer marketplace conversations:', error.response?.data || error.message);
      setMarketplaceChatsError(
        error.response?.data?.message || error.message || 'Could not load product messages.'
      );
    } finally {
      hasLoadedMarketplaceChats.current = true;
      setLoadingMarketplaceChats(false);
    }
  }, []);

  useEffect(() => {
    getUser().then(setUser);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadListings();
      loadMarketplaceChats();
      const interval = setInterval(loadMarketplaceChats, 10000);
      return () => clearInterval(interval);
    }, [loadListings, loadMarketplaceChats])
  );

  const openDrawer = () => {
    setDrawerOpen(true);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  };

  const closeDrawer = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: -280,
      duration: 250,
      useNativeDriver: true,
    }).start(() => setDrawerOpen(false));
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout(navigation) },
    ]);
  };

  const openCreateForm = async () => {
    setLoadingAddress(true);
    let location = '';
    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in again to load your profile address.');
      const response = await axios.get(`${BACKEND_URL}/api/v1/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 15000,
      });
      setUser(response.data.user);
      location = getProfileAddress(response.data.user?.address);
    } catch (error) {
      console.error('Could not fetch profile address for marketplace listing:', error.response?.data || error.message);
      const storedUser = await getUser();
      setUser(storedUser);
      location = getProfileAddress(storedUser?.address);
    }

    setEditingListing(null);
    setForm({ ...emptyForm, location });
    setNewImages([]);
    setExistingImages([]);
    setFormVisible(true);
    setLoadingAddress(false);
    if (!location) {
      Alert.alert(
        'Address not found',
        'Add an address to your profile or enter the item location manually.'
      );
    }
  };

  const openEditForm = (listing) => {
    setEditingListing(listing);
    const category = listing.category === 'seedlings' ? 'peppercorn' : listing.category || 'other';
    const allowedPriceUnits = priceUnitOptionsByCategory[category] || ['kg', 'pcs'];
    setForm({
      title: listing.title || '',
      description: listing.description || '',
      category,
      price: String(listing.price ?? ''),
      priceUnit: allowedPriceUnits.includes(listing.priceUnit) ? listing.priceUnit : allowedPriceUnits[0],
      quantity: String(listing.quantity ?? ''),
      location: listing.location || '',
    });
    setNewImages([]);
    setExistingImages(listingImages(listing));
    setFormVisible(true);
  };

  const pickImages = async () => {
    const availableSlots = 5 - existingImages.length - newImages.length;
    if (availableSlots <= 0) {
      Alert.alert('Photo limit reached', 'A listing can have up to 5 photos.');
      return;
    }

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Photo access needed', 'Allow photo access to add pictures of your item.');
        return;
      }

      let result;
      try {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsMultipleSelection: true,
          selectionLimit: availableSlots,
          quality: 0.75,
        });
      } catch (error) {
        console.warn('Multi-photo selection is unavailable; opening the single-photo picker.', error);
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.75,
        });
      }
      if (!result.canceled) {
        const selected = (result.assets || [])
          .filter((asset) => asset.uri)
          .map((asset) => ({
            uri: asset.uri,
            name: asset.fileName || `marketplace-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`,
            type: asset.mimeType || 'image/jpeg',
          }));
        setNewImages((current) => [...current, ...selected].slice(0, 5 - existingImages.length));
      }
    } catch (error) {
      console.error('Could not select marketplace photos:', error);
      Alert.alert('Photo selection failed', 'Please try selecting your photos again.');
    }
  };

  const saveListing = async () => {
    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.price.trim() ||
      !form.priceUnit.trim() ||
      !form.quantity.trim() ||
      !form.location.trim()
    ) {
      Alert.alert('Complete the listing', 'Fill in each field before saving.');
      return;
    }
    if (!Number.isFinite(Number(form.price)) || Number(form.price) < 0) {
      Alert.alert('Check the price', 'Enter a valid price of zero or more.');
      return;
    }
    if (!Number.isFinite(Number(form.quantity)) || Number(form.quantity) < 0) {
      Alert.alert('Check the quantity', 'Enter a valid quantity of zero or more.');
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error('Please sign in again to save a listing.');
      }
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => payload.append(key, value.trim()));
      if (editingListing) {
        payload.append('keepImageIds', JSON.stringify(existingImages.map((image) => image.public_id || '')));
      }
      newImages.forEach((image) => payload.append('images', image));

      const url = editingListing
        ? `${BACKEND_URL}/api/v1/marketplace/my-listings/${editingListing._id}`
        : `${BACKEND_URL}/api/v1/marketplace/my-listings`;
      const response = await axios.request({
        method: editingListing ? 'put' : 'post',
        url,
        data: payload,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
        timeout: 30000,
      });
      setFormVisible(false);
      await loadListings();
      Alert.alert('Saved', response.data.message || 'Your listing has been saved.');
    } catch (error) {
      console.error('Could not save farmer listing:', error.response?.data || error.message);
      Alert.alert('Could not save listing', error.response?.data?.message || error.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (listing, status) => {
    if (listing.status === status) return;
    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in again.');
      await axios.patch(
        `${BACKEND_URL}/api/v1/marketplace/my-listings/${listing._id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
      );
      await loadListings();
    } catch (error) {
      console.error('Could not update listing status:', error.response?.data || error.message);
      Alert.alert('Could not update listing', error.response?.data?.message || error.message || 'Please try again.');
    }
  };

  const deleteListing = (listing) => {
    Alert.alert('Delete listing?', `“${listing.title}” will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const token = await getToken();
            if (!token) throw new Error('Please sign in again.');
            await axios.delete(`${BACKEND_URL}/api/v1/marketplace/my-listings/${listing._id}`, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 15000,
            });
            await loadListings();
          } catch (error) {
            console.error('Could not delete listing:', error.response?.data || error.message);
            Alert.alert('Could not delete listing', error.response?.data?.message || error.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  const visibleListings = filter === 'all'
    ? listings
    : listings.filter((listing) => listing.status === filter);
  const statusCounts = {
    all: listings.length,
    available: listings.filter((listing) => listing.status === 'available').length,
    sold: listings.filter((listing) => listing.status === 'sold').length,
    inactive: listings.filter((listing) => listing.status === 'inactive').length,
  };

  const openMarketplaceChatList = () => {
    navigation.navigate('Messenger', { marketplaceOnly: true });
  };

  const renderMarketplaceChat = (chat) => {
    const buyer = chat.friend;
    return (
      <AppTouchableOpacity
        key={chat._id}
        style={styles.inquiryChat}
        onPress={() => navigation.navigate('Messenger', {
          marketplaceOnly: true,
          marketplaceOpenChat: chat,
          marketplaceOpenChatRequestId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        })}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Message from ${buyer?.name || 'a buyer'} about ${chat.marketplaceListing?.title || 'a listing'}`}
        accessibilityHint="Open buyer conversation"
      >
        <Image
          source={{ uri: buyer?.avatar?.url || `https://ui-avatars.com/api/?name=${buyer?.name || 'Buyer'}` }}
          style={styles.inquiryAvatar}
        />
        <AppView style={styles.inquiryChatDetails}>
          <AppText style={styles.inquiryBuyerName} numberOfLines={1}>{buyer?.name || 'Marketplace buyer'}</AppText>
          <AppText style={styles.inquiryListingTitle} numberOfLines={1}>
            {chat.marketplaceListing?.title || 'Marketplace listing'}
          </AppText>
          <AppText style={styles.inquiryLastMessage} numberOfLines={1}>
            {chat.lastMessage || 'Tap to reply'}
          </AppText>
        </AppView>
        <AppView style={styles.inquiryRight}>
          <AppText style={styles.inquiryTime}>
            {chat.lastMessageTime ? new Date(chat.lastMessageTime).toLocaleDateString() : ''}
          </AppText>
          {!!chat.unreadCount && (
            <AppView style={styles.inquiryUnreadBadge}>
              <AppText style={styles.inquiryUnreadText}>{chat.unreadCount}</AppText>
            </AppView>
          )}
        </AppView>
      </AppTouchableOpacity>
    );
  };

  const renderListing = (listing) => {
    const photos = listingImages(listing);
    const listingStatus = statusOptions.find((option) => option.value === listing.status)?.label || 'Unknown';
    return (
      <AppView key={listing._id} style={styles.listingCard}>
        {photos.length ? (
          <AppView>
            <Image
              source={{ uri: photos[0].url }}
              style={styles.listingCover}
              resizeMode="contain"
              accessibilityLabel={`${listing.title} photo`}
            />
            {photos.length > 1 && (
              <AppView style={styles.listingPhotoCount}>
                <Feather name="image" size={12} color="#FFFFFF" />
                <AppText style={styles.listingPhotoCountText}>{photos.length} photos</AppText>
              </AppView>
            )}
            {photos.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.listingThumbnails}
              >
                {photos.slice(1, 5).map((photo, index) => (
                  <Image key={`${photo.public_id || photo.url}-${index}`} source={{ uri: photo.url }} style={styles.listingThumbnail} />
                ))}
              </ScrollView>
            )}
          </AppView>
        ) : (
          <AppView style={styles.listingImagePlaceholder}>
            <Feather name="package" size={25} color="#4F8066" />
            <AppText style={styles.listingImagePlaceholderText}>No photo added</AppText>
          </AppView>
        )}
        <AppView style={styles.listingInfo}>
          <AppText style={styles.categoryText}>{categoryLabel(listing.category)}</AppText>
          <AppText style={styles.listingTitle} numberOfLines={2}>{listing.title}</AppText>
          <AppText style={styles.priceText}>
            ₱{Number(listing.price).toLocaleString('en-PH')} / {listing.priceUnit}
          </AppText>
        </AppView>
        <AppText style={styles.listingDescription} numberOfLines={3}>{listing.description}</AppText>
        <AppView style={styles.listingMeta}>
          <AppView style={styles.metaItem}>
            <Feather name="box" size={14} color="#6D8075" />
            <AppText style={styles.metaText}>{listing.quantity} available</AppText>
          </AppView>
          <AppView style={styles.metaItem}>
            <Feather name="map-pin" size={14} color="#6D8075" />
            <AppText style={styles.metaText} numberOfLines={1}>{listing.location}</AppText>
          </AppView>
        </AppView>
        <AppText style={styles.statusHelp}>Choose how buyers see this listing:</AppText>
        <AppView style={styles.statusChoices}>
          {statusOptions.map((option) => {
            const selected = listing.status === option.value;
            return (
              <AppTouchableOpacity
                key={option.value}
                style={[
                  styles.statusChoice,
                  selected && { backgroundColor: `${option.color}16`, borderColor: `${option.color}55` },
                ]}
                onPress={() => changeStatus(listing, option.value)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`Set listing status to ${selected && option.value === 'inactive' ? 'paused' : option.label}`}
              >
                {selected && <Feather name="check" size={12} color={option.color} />}
                <AppText style={[styles.statusChoiceText, selected && { color: option.color, fontWeight: '700' }]}>
                  {selected && option.value === 'inactive' ? 'Paused' : option.label}
                </AppText>
              </AppTouchableOpacity>
            );
          })}
        </AppView>
        <AppText style={styles.currentStatusText}>Current status: {listingStatus}</AppText>
        <AppView style={styles.listingActions}>
          <AppTouchableOpacity
            style={styles.editButton}
            onPress={() => openEditForm(listing)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${listing.title}`}
          >
            <Feather name="edit-2" size={15} color="#1B4D3E" />
            <AppText style={styles.editButtonText}>Edit</AppText>
          </AppTouchableOpacity>
          <AppTouchableOpacity
            style={styles.deleteButton}
            onPress={() => deleteListing(listing)}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${listing.title}`}
          >
            <Feather name="trash-2" size={15} color="#B7463E" />
            <AppText style={styles.deleteButtonText}>Delete</AppText>
          </AppTouchableOpacity>
        </AppView>
      </AppView>
    );
  };

  return (
    <AppSafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <AppStatusBar
        barStyle={theme === 'dark' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />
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
        <AppView style={styles.hero}>
          <AppView style={styles.heroCopy}>
            <AppText style={styles.eyebrow}>FARMER MARKETPLACE</AppText>
            <AppText style={styles.heroTitle}>Sell your farm items</AppText>
            <AppText style={styles.heroSubtitle}>Add items for sale and manage messages from buyers.</AppText>
          </AppView>
          <AppView style={styles.heroIcon}>
            <Feather name="shopping-bag" size={25} color="#FFFFFF" />
          </AppView>
        </AppView>

        <AppTouchableOpacity
          style={styles.createButton}
          onPress={openCreateForm}
          disabled={loadingAddress}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {loadingAddress ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Feather name="plus" size={19} color="#FFFFFF" />
              <AppText style={styles.createButtonText}>Add an item for sale</AppText>
            </>
          )}
        </AppTouchableOpacity>
        <AppTouchableOpacity
          style={styles.browseButton}
          onPress={() => navigation.navigate('MarketplaceBrowse')}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Feather name="shopping-cart" size={16} color="#1B4D3E" />
          <AppText style={styles.browseButtonText}>See items from other farmers</AppText>
          <Feather name="arrow-up-right" size={15} color="#1B4D3E" />
        </AppTouchableOpacity>

        <AppView style={styles.inquiriesSection}>
          <AppView style={styles.inquiriesHeader}>
            <AppView style={styles.inquiriesHeaderCopy}>
              <AppText style={styles.inquiriesTitle}>Messages from buyers</AppText>
              <AppText style={styles.inquiriesSubtitle}>Open a message to reply to someone interested in your item.</AppText>
            </AppView>
            <AppTouchableOpacity
              onPress={loadMarketplaceChats}
              disabled={loadingMarketplaceChats}
              style={styles.inquiriesRefresh}
              accessibilityRole="button"
              accessibilityLabel="Refresh product messages"
            >
              {loadingMarketplaceChats ? (
                <ActivityIndicator size="small" color="#315B49" />
              ) : (
                <Feather name="refresh-cw" size={16} color="#315B49" />
              )}
            </AppTouchableOpacity>
          </AppView>
          {loadingMarketplaceChats && marketplaceChats.length === 0 ? (
            <ActivityIndicator size="small" color="#1B4D3E" style={styles.inquiriesLoading} />
          ) : marketplaceChatsError && marketplaceChats.length === 0 ? (
            <AppView style={styles.inquiriesEmpty}>
              <AppText style={styles.inquiriesEmptyText}>{marketplaceChatsError}</AppText>
              <AppTouchableOpacity onPress={loadMarketplaceChats} style={styles.inquiriesRetry}>
                <AppText style={styles.inquiriesRetryText}>Try again</AppText>
              </AppTouchableOpacity>
            </AppView>
          ) : marketplaceChats.length ? (
            <>
              {marketplaceChats.slice(0, 3).map(renderMarketplaceChat)}
              {marketplaceChats.length > 3 && (
                <AppTouchableOpacity
                  onPress={openMarketplaceChatList}
                  style={styles.inquiriesViewAll}
                  accessibilityRole="button"
                >
                  <AppText style={styles.inquiriesViewAllText}>See all {marketplaceChats.length} buyer messages</AppText>
                  <Feather name="arrow-right" size={15} color="#1B4D3E" />
                </AppTouchableOpacity>
              )}
            </>
          ) : (
            <AppView style={styles.inquiriesEmpty}>
              <Feather name="message-circle" size={22} color="#71917E" />
              <AppText style={styles.inquiriesEmptyText}>No buyers have messaged about your products yet.</AppText>
            </AppView>
          )}
        </AppView>

        <AppView style={styles.summaryRow}>
          <AppView style={styles.summaryCard}>
            <AppText style={styles.summaryValue}>{statusCounts.all}</AppText>
            <AppText style={styles.summaryLabel}>All items</AppText>
          </AppView>
          <AppView style={styles.summaryCard}>
            <AppText style={[styles.summaryValue, { color: '#237A4B' }]}>{statusCounts.available}</AppText>
            <AppText style={styles.summaryLabel}>For sale</AppText>
          </AppView>
          <AppView style={styles.summaryCard}>
            <AppText style={[styles.summaryValue, { color: '#A26813' }]}>{statusCounts.sold}</AppText>
            <AppText style={styles.summaryLabel}>Sold</AppText>
          </AppView>
        </AppView>

        <AppView style={styles.sectionHeader}>
          <AppView>
            <AppText style={styles.sectionTitle}>Your items</AppText>
            <AppText style={styles.sectionSubtitle}>Change prices, quantities, or whether an item is for sale.</AppText>
          </AppView>
          <AppTouchableOpacity
            onPress={loadListings}
            disabled={loading}
            style={styles.refreshButton}
            accessibilityRole="button"
            accessibilityLabel="Refresh your items"
          >
            <Feather name="refresh-cw" size={17} color="#315B49" />
            <AppText style={styles.refreshButtonText}>Refresh</AppText>
          </AppTouchableOpacity>
        </AppView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {[
            { value: 'all', label: 'All' },
            { value: 'available', label: 'For sale' },
            { value: 'sold', label: 'Sold' },
            { value: 'inactive', label: 'Paused' },
          ].map((option) => (
            <AppTouchableOpacity
              key={option.value}
              style={[styles.filterChip, filter === option.value && styles.filterChipActive]}
              onPress={() => setFilter(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === option.value }}
            >
              <AppText style={[styles.filterText, filter === option.value && styles.filterTextActive]}>
                {option.label} ({statusCounts[option.value]})
              </AppText>
            </AppTouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <AppView style={styles.loadingState}>
            <ActivityIndicator size="large" color="#1B4D3E" />
            <AppText style={styles.loadingText}>Loading your listings...</AppText>
          </AppView>
        ) : visibleListings.length ? (
          visibleListings.map(renderListing)
        ) : (
          <AppView style={styles.emptyState}>
            <AppView style={styles.emptyIcon}>
              <Feather name={filter === 'all' ? 'shopping-bag' : 'filter'} size={26} color="#4F8066" />
            </AppView>
            <AppText style={styles.emptyTitle}>
              {filter === 'all'
                ? 'No items added yet'
                : filter === 'available'
                  ? 'No items for sale'
                  : filter === 'inactive'
                    ? 'No paused items'
                    : 'No sold items'}
            </AppText>
            <AppText style={styles.emptySubtitle}>
              {filter === 'all'
                ? 'Add your first item so buyers can find it.'
                : 'Choose another filter to see your other items.'}
            </AppText>
            {filter === 'all' && (
              <AppTouchableOpacity
                style={styles.emptyCreateButton}
                onPress={openCreateForm}
                disabled={loadingAddress}
              >
                <AppText style={styles.emptyCreateText}>Add your first item</AppText>
              </AppTouchableOpacity>
            )}
          </AppView>
        )}
        <AppView style={{ height: 30 }} />
      </ScrollView>

      <Modal
        visible={formVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFormVisible(false)}
      >
        <AppSafeAreaView style={styles.modalSafeArea}>
          <AppView style={styles.modalHeader}>
            <AppView>
              <AppText style={styles.modalEyebrow}>{editingListing ? 'UPDATE YOUR ITEM' : 'ADD AN ITEM FOR SALE'}</AppText>
              <AppText style={styles.modalTitle}>{editingListing ? 'Edit item details' : 'Add an item'}</AppText>
            </AppView>
            <AppTouchableOpacity style={styles.modalClose} onPress={() => setFormVisible(false)}>
              <Feather name="x" size={21} color="#315B49" />
            </AppTouchableOpacity>
          </AppView>
          <ScrollView
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <AppText style={styles.formIntro}>
              Add the item details buyers need. Fields marked required must be filled in.
            </AppText>
            <AppView style={styles.photoSection}>
              <AppView style={styles.photoSectionHeader}>
                <AppText style={styles.fieldLabel}>Photos (optional)</AppText>
                <AppText style={styles.photoCount}>{existingImages.length + newImages.length} of 5</AppText>
              </AppView>
              <AppText style={styles.photoHelp}>Add clear photos so buyers can see what you are selling.</AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.photoStrip}
              >
                {existingImages.map((photo, index) => (
                  <AppView key={`existing-${photo.public_id || index}`} style={styles.photoThumbWrap}>
                    <Image source={{ uri: photo.url }} style={styles.photoThumb} />
                    <AppTouchableOpacity
                      style={styles.removePhotoButton}
                      onPress={() => setExistingImages((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove photo ${index + 1}`}
                    >
                      <Feather name="x" size={13} color="#FFFFFF" />
                    </AppTouchableOpacity>
                  </AppView>
                ))}
                {newImages.map((photo, index) => (
                  <AppView key={`new-${photo.uri}`} style={styles.photoThumbWrap}>
                    <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                    <AppTouchableOpacity
                      style={styles.removePhotoButton}
                      onPress={() => setNewImages((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove new photo ${index + 1}`}
                    >
                      <Feather name="x" size={13} color="#FFFFFF" />
                    </AppTouchableOpacity>
                  </AppView>
                ))}
                {existingImages.length + newImages.length < 5 && (
                  <AppTouchableOpacity
                    style={styles.addPhotoButton}
                    onPress={pickImages}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Add photos of your item"
                  >
                    <Feather name="plus" size={22} color="#4F8066" />
                    <AppText style={styles.addPhotoText}>Add photos</AppText>
                  </AppTouchableOpacity>
                )}
              </ScrollView>
            </AppView>

            <AppText style={styles.fieldLabel}>What are you selling? (required)</AppText>
            <AppView style={styles.categoryGrid}>
              {categoryOptions.map((option) => {
                const selected = form.category === option.value;
                return (
                  <AppTouchableOpacity
                    key={option.value}
                    style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      const units = priceUnitOptionsByCategory[option.value] || ['kg', 'pcs'];
                      setForm((current) => ({
                        ...current,
                        category: option.value,
                        priceUnit: units.includes(current.priceUnit) ? current.priceUnit : units[0],
                      }));
                    }}
                  >
                    <AppText style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>
                      {option.label}
                    </AppText>
                  </AppTouchableOpacity>
                );
              })}
            </AppView>

            <AppText style={styles.fieldLabel}>Item or service name (required)</AppText>
            <AppTextInput
              style={styles.input}
              value={form.title}
              onChangeText={(title) => setForm((current) => ({ ...current, title }))}
              placeholder="Example: Dried black pepper"
              maxLength={100}
              accessibilityLabel="Item or service name"
            />

            <AppText style={styles.fieldLabel}>Tell buyers about it (required)</AppText>
            <AppTextInput
              style={[styles.input, styles.multilineInput]}
              value={form.description}
              onChangeText={(description) => setForm((current) => ({ ...current, description }))}
              placeholder="Describe its quality, size, or condition"
              multiline
              maxLength={1500}
              textAlignVertical="top"
              accessibilityLabel="Description for buyers"
            />

            <AppText style={styles.fieldLabel}>Price in pesos (required)</AppText>
            <AppTextInput
              style={styles.input}
              value={form.price}
              onChangeText={(price) => setForm((current) => ({ ...current, price }))}
              placeholder="Example: 250"
              keyboardType="decimal-pad"
              accessibilityLabel="Price in pesos"
            />
            <AppText style={styles.fieldLabel}>Price for each...</AppText>
            <AppView style={styles.priceUnitOptions}>
              {(priceUnitOptionsByCategory[form.category] || ['kg', 'pcs']).map((unit) => {
                const selected = form.priceUnit === unit;
                return (
                  <AppTouchableOpacity
                    key={unit}
                    style={[styles.priceUnitOption, selected && styles.priceUnitOptionSelected]}
                    onPress={() => setForm((current) => ({ ...current, priceUnit: unit }))}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <AppText style={[styles.priceUnitOptionText, selected && styles.priceUnitOptionTextSelected]}>
                      {priceUnitLabels[unit]}
                    </AppText>
                  </AppTouchableOpacity>
                );
              })}
            </AppView>
            {!!form.price && (
              <AppText style={styles.priceHelp}>
                Buyers will see: ₱{form.price} {priceUnitLabels[form.priceUnit]?.toLowerCase()}
              </AppText>
            )}

            <AppText style={styles.fieldLabel}>How many are available? (required)</AppText>
            <AppTextInput
              style={styles.input}
              value={form.quantity}
              onChangeText={(quantity) => setForm((current) => ({ ...current, quantity }))}
              placeholder={form.priceUnit === 'kg' ? 'Enter amount in kilograms' : 'Enter number available'}
              keyboardType="decimal-pad"
              accessibilityLabel="Available quantity"
            />

            <AppText style={styles.fieldLabel}>Where is it located? (required)</AppText>
            <AppTextInput
              style={styles.input}
              value={form.location}
              onChangeText={(location) => setForm((current) => ({ ...current, location }))}
              placeholder="Enter town, barangay, or address"
              maxLength={120}
              accessibilityLabel="Item location"
            />
            <AppText style={styles.locationHint}>
              {form.location
                ? 'This starts with your profile address. Change it if your item is somewhere else.'
                : 'Enter where buyers can find or collect this item.'}
            </AppText>

            <AppTouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={saveListing}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <>
                  <ActivityIndicator color="#FFFFFF" />
                  <AppText style={styles.saveButtonText}>Saving item...</AppText>
                </>
              ) : (
                <>
                  <Feather name="check" size={18} color="#FFFFFF" />
                  <AppText style={styles.saveButtonText}>{editingListing ? 'Save item details' : 'Post item for sale'}</AppText>
                </>
              )}
            </AppTouchableOpacity>
            <AppView style={{ height: 25 }} />
          </ScrollView>
        </AppSafeAreaView>
      </Modal>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F7F4',
  },
  content: {
    padding: 17,
    paddingBottom: 40,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E3B2E',
    borderRadius: 20,
    padding: 19,
    marginBottom: 14,
  },
  heroCopy: {
    flex: 1,
    paddingRight: 10,
  },
  eyebrow: {
    color: '#B9D7C8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    marginBottom: 5,
  },
  heroSubtitle: {
    color: '#E0ECE5',
    fontSize: 14,
    lineHeight: 20,
  },
  heroIcon: {
    width: 49,
    height: 49,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    minHeight: 52,
    backgroundColor: '#198754',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
    elevation: 3,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  browseButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#C9DCCF',
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    marginBottom: 17,
  },
  browseButtonText: {
    color: '#1B4D3E',
    fontSize: 14,
    fontWeight: '700',
  },
  inquiriesSection: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 16,
    padding: 13,
    marginBottom: 21,
  },
  inquiriesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  inquiriesHeaderCopy: {
    flex: 1,
    paddingRight: 8,
  },
  inquiriesTitle: {
    color: '#0E3B2E',
    fontSize: 17,
    fontWeight: '800',
  },
  inquiriesSubtitle: {
    color: '#718179',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  inquiriesRefresh: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inquiriesLoading: {
    paddingVertical: 13,
  },
  inquiryChat: {
    minHeight: 69,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#EEF2EF',
    paddingVertical: 9,
    gap: 10,
  },
  inquiryAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EAF4EF',
  },
  inquiryChatDetails: {
    flex: 1,
  },
  inquiryBuyerName: {
    color: '#173F32',
    fontSize: 14,
    fontWeight: '800',
  },
  inquiryListingTitle: {
    color: '#4C8064',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  inquiryLastMessage: {
    color: '#718179',
    fontSize: 12,
    marginTop: 3,
  },
  inquiryRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  inquiryTime: {
    color: '#87958D',
    fontSize: 11,
  },
  inquiryUnreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: '#198754',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inquiryUnreadText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  inquiriesEmpty: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 14,
    gap: 7,
  },
  inquiriesEmptyText: {
    color: '#718179',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  inquiriesRetry: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#EAF4EF',
  },
  inquiriesRetryText: {
    color: '#1B4D3E',
    fontSize: 13,
    fontWeight: '700',
  },
  inquiriesViewAll: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: '#EEF2EF',
    gap: 7,
  },
  inquiriesViewAllText: {
    color: '#1B4D3E',
    fontSize: 13,
    fontWeight: '800',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 25,
  },
  summaryCard: {
    flex: 1,
    minHeight: 72,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EAE5',
    borderRadius: 15,
    justifyContent: 'center',
    paddingHorizontal: 13,
  },
  summaryValue: {
    color: '#173F32',
    fontSize: 20,
    fontWeight: '800',
  },
  summaryLabel: {
    color: '#718179',
    fontSize: 12,
    marginTop: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#0E3B2E',
    fontSize: 18,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: '#718179',
    fontSize: 13,
    marginTop: 3,
  },
  refreshButton: {
    minHeight: 38,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#E6F1EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshButtonText: {
    color: '#315B49',
    fontSize: 12,
    fontWeight: '700',
  },
  filters: {
    gap: 8,
    paddingBottom: 13,
  },
  filterChip: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DDE7E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  filterChipActive: {
    borderColor: '#1B4D3E',
    backgroundColor: '#1B4D3E',
  },
  filterText: {
    color: '#5D7066',
    fontSize: 13,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listingCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  listingTop: {
    marginBottom: 11,
  },
  listingCover: {
    width: '100%',
    height: 220,
    borderRadius: 13,
    backgroundColor: '#EAF4EF',
  },
  listingPhotoCount: {
    position: 'absolute',
    right: 9,
    bottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(14,59,46,0.88)',
  },
  listingPhotoCountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  listingThumbnails: {
    gap: 7,
    paddingTop: 8,
  },
  listingThumbnail: {
    width: 57,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#EAF4EF',
  },
  listingImagePlaceholder: {
    width: '100%',
    height: 145,
    borderRadius: 13,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 11,
    gap: 7,
  },
  listingImagePlaceholderText: {
    color: '#4F8066',
    fontSize: 13,
    fontWeight: '600',
  },
  listingInfo: {
    marginBottom: 10,
  },
  categoryText: {
    color: '#4C8064',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 3,
  },
  listingTitle: {
    color: '#173F32',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 5,
  },
  priceText: {
    color: '#16804E',
    fontSize: 16,
    fontWeight: '800',
  },
  listingDescription: {
    color: '#63756C',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  listingMeta: {
    gap: 8,
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    color: '#6D8075',
    flex: 1,
    fontSize: 13,
  },
  statusHelp: {
    color: '#718179',
    fontSize: 13,
    marginBottom: 7,
  },
  statusChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 11,
  },
  statusChoice: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2EAE5',
    borderRadius: 20,
    paddingHorizontal: 12,
    gap: 5,
  },
  statusChoiceText: {
    color: '#65766D',
    fontSize: 13,
    fontWeight: '600',
  },
  currentStatusText: {
    color: '#52685E',
    fontSize: 12,
    marginTop: -4,
    marginBottom: 11,
  },
  listingActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#EEF2EF',
    paddingTop: 10,
    gap: 10,
  },
  editButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#EAF4EF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  editButtonText: {
    color: '#1B4D3E',
    fontSize: 14,
    fontWeight: '700',
  },
  deleteButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#FFF0EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteButtonText: {
    color: '#B7463E',
    fontSize: 14,
    fontWeight: '700',
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: 45,
  },
  loadingText: {
    color: '#718179',
    fontSize: 14,
    marginTop: 10,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E9E4',
    borderWidth: 1,
    borderRadius: 18,
    padding: 25,
    marginTop: 4,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  emptyTitle: {
    color: '#173F32',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 5,
  },
  emptySubtitle: {
    color: '#718179',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 14,
  },
  emptyCreateButton: {
    backgroundColor: '#EAF4EF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  emptyCreateText: {
    color: '#1B4D3E',
    fontSize: 12,
    fontWeight: '700',
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#F5F8F6',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E4EBE6',
  },
  modalEyebrow: {
    color: '#5B8C70',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  modalTitle: {
    color: '#173F32',
    fontSize: 20,
    fontWeight: '800',
  },
  modalClose: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formContent: {
    padding: 18,
    paddingBottom: 28,
  },
  formIntro: {
    color: '#5D7066',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  photoSection: {
    marginBottom: 18,
  },
  photoSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  photoCount: {
    color: '#708177',
    fontSize: 13,
    fontWeight: '700',
  },
  photoHelp: {
    color: '#718179',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 8,
  },
  photoStrip: {
    gap: 9,
    paddingVertical: 2,
    paddingRight: 4,
  },
  photoThumbWrap: {
    position: 'relative',
  },
  photoThumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
    backgroundColor: '#EAF4EF',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: 'rgba(25,45,34,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoButton: {
    width: 88,
    height: 88,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#9BB8A6',
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  addPhotoText: {
    color: '#4F8066',
    fontSize: 12,
    fontWeight: '600',
  },
  fieldLabel: {
    color: '#264E3D',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 4,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  categoryChip: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DDE7E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  categoryChipSelected: {
    borderColor: '#1B4D3E',
    backgroundColor: '#1B4D3E',
  },
  categoryChipText: {
    color: '#5D7066',
    fontSize: 13,
    fontWeight: '600',
  },
  categoryChipTextSelected: {
    color: '#FFFFFF',
  },
  priceUnitOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 13,
  },
  priceUnitOption: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DDE7E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  priceUnitOptionSelected: {
    borderColor: '#1B4D3E',
    backgroundColor: '#EAF4EF',
  },
  priceUnitOptionText: {
    color: '#5D7066',
    fontSize: 13,
    fontWeight: '700',
  },
  priceUnitOptionTextSelected: {
    color: '#1B4D3E',
  },
  priceHelp: {
    color: '#5D7066',
    fontSize: 13,
    lineHeight: 19,
    marginTop: -7,
    marginBottom: 13,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    color: '#173F32',
    fontSize: 14,
    paddingHorizontal: 14,
    marginBottom: 13,
  },
  multilineInput: {
    minHeight: 92,
    paddingTop: 12,
  },
  locationHint: {
    color: '#718179',
    fontSize: 13,
    lineHeight: 19,
    marginTop: -7,
    marginBottom: 13,
  },
  saveButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#198754',
    borderRadius: 13,
    marginTop: 8,
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});

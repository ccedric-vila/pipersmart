import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { useFocusEffect } from '@react-navigation/native';
import MobileHeader from '../../shared/MobileHeader';
import { getToken, getUser, logout } from '../../utils/helpers';

const categoryOptions = [
  { value: 'black-pepper', label: 'Black pepper' },
  { value: 'peppercorn', label: 'Peppercorn' },
  { value: 'farming-supplies', label: 'Farm supplies' },
  { value: 'equipment', label: 'Equipment' },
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
  pcs: 'Per pcs',
  hour: 'Per hour',
  day: 'Per day',
};

const statusOptions = [
  { value: 'available', label: 'Available', color: '#237A4B' },
  { value: 'sold', label: 'Sold', color: '#A26813' },
  { value: 'inactive', label: 'Paused', color: '#69766F' },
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
  [address?.street, address?.barangay, address?.city, address?.zipcode]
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
        Alert.alert('Permission required', 'Allow photo access to add listing photos.');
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
      <TouchableOpacity
        key={chat._id}
        style={styles.inquiryChat}
        onPress={() => navigation.navigate('Messenger', {
          marketplaceOnly: true,
          marketplaceOpenChat: chat,
          marketplaceOpenChatRequestId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        })}
        activeOpacity={0.8}
      >
        <Image
          source={{ uri: buyer?.avatar?.url || `https://ui-avatars.com/api/?name=${buyer?.name || 'Buyer'}` }}
          style={styles.inquiryAvatar}
        />
        <View style={styles.inquiryChatDetails}>
          <Text style={styles.inquiryBuyerName} numberOfLines={1}>{buyer?.name || 'Marketplace buyer'}</Text>
          <Text style={styles.inquiryListingTitle} numberOfLines={1}>
            {chat.marketplaceListing?.title || 'Marketplace listing'}
          </Text>
          <Text style={styles.inquiryLastMessage} numberOfLines={1}>
            {chat.lastMessage || 'Open conversation'}
          </Text>
        </View>
        <View style={styles.inquiryRight}>
          <Text style={styles.inquiryTime}>
            {chat.lastMessageTime ? new Date(chat.lastMessageTime).toLocaleDateString() : ''}
          </Text>
          {!!chat.unreadCount && (
            <View style={styles.inquiryUnreadBadge}>
              <Text style={styles.inquiryUnreadText}>{chat.unreadCount}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderListing = (listing) => {
    const photos = listingImages(listing);
    return (
      <View key={listing._id} style={styles.listingCard}>
        {photos.length ? (
          <View>
            <Image source={{ uri: photos[0].url }} style={styles.listingCover} />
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
          </View>
        ) : (
          <View style={styles.listingImagePlaceholder}>
            <Feather name="package" size={25} color="#4F8066" />
          </View>
        )}
        <View style={styles.listingInfo}>
          <Text style={styles.categoryText}>{categoryLabel(listing.category)}</Text>
          <Text style={styles.listingTitle} numberOfLines={2}>{listing.title}</Text>
          <Text style={styles.priceText}>
            ₱{Number(listing.price).toLocaleString('en-PH')} / {listing.priceUnit}
          </Text>
        </View>
        <Text style={styles.listingDescription} numberOfLines={3}>{listing.description}</Text>
        <View style={styles.listingMeta}>
          <Text style={styles.metaText}>
            <Feather name="box" size={13} color="#6D8075" /> {listing.quantity} available
          </Text>
          <Text style={styles.metaText} numberOfLines={1}>
            <Feather name="map-pin" size={13} color="#6D8075" /> {listing.location}
          </Text>
        </View>
        <View style={styles.statusChoices}>
          {statusOptions.map((option) => {
            const selected = listing.status === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.statusChoice,
                  selected && { backgroundColor: `${option.color}16`, borderColor: `${option.color}55` },
                ]}
                onPress={() => changeStatus(listing, option.value)}
                activeOpacity={0.75}
              >
                <View style={[styles.statusDot, { backgroundColor: option.color }]} />
                <Text style={[styles.statusChoiceText, selected && { color: option.color, fontWeight: '700' }]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.listingActions}>
          <TouchableOpacity style={styles.editButton} onPress={() => openEditForm(listing)}>
            <Feather name="edit-2" size={15} color="#1B4D3E" />
            <Text style={styles.editButtonText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteButton} onPress={() => deleteListing(listing)}>
            <Feather name="trash-2" size={15} color="#B7463E" />
            <Text style={styles.deleteButtonText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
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
        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>FARMER MARKETPLACE</Text>
            <Text style={styles.heroTitle}>Your listings</Text>
            <Text style={styles.heroSubtitle}>Create and manage what you offer to the pepper community.</Text>
          </View>
          <View style={styles.heroIcon}>
            <Feather name="shopping-bag" size={25} color="#FFFFFF" />
          </View>
        </View>

        <TouchableOpacity
          style={styles.createButton}
          onPress={openCreateForm}
          disabled={loadingAddress}
          activeOpacity={0.85}
        >
          {loadingAddress ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Feather name="plus" size={19} color="#FFFFFF" />
              <Text style={styles.createButtonText}>Create a listing</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.browseButton}
          onPress={() => navigation.navigate('MarketplaceBrowse')}
          activeOpacity={0.8}
        >
          <Feather name="shopping-cart" size={16} color="#1B4D3E" />
          <Text style={styles.browseButtonText}>Browse available items</Text>
          <Feather name="arrow-up-right" size={15} color="#1B4D3E" />
        </TouchableOpacity>

        <View style={styles.inquiriesSection}>
          <View style={styles.inquiriesHeader}>
            <View style={styles.inquiriesHeaderCopy}>
              <Text style={styles.inquiriesTitle}>Product messages</Text>
              <Text style={styles.inquiriesSubtitle}>Buyers who have messaged you about your listings.</Text>
            </View>
            <TouchableOpacity
              onPress={loadMarketplaceChats}
              disabled={loadingMarketplaceChats}
              style={styles.inquiriesRefresh}
              accessibilityLabel="Refresh product messages"
            >
              {loadingMarketplaceChats ? (
                <ActivityIndicator size="small" color="#315B49" />
              ) : (
                <Feather name="refresh-cw" size={16} color="#315B49" />
              )}
            </TouchableOpacity>
          </View>
          {loadingMarketplaceChats && marketplaceChats.length === 0 ? (
            <ActivityIndicator size="small" color="#1B4D3E" style={styles.inquiriesLoading} />
          ) : marketplaceChatsError && marketplaceChats.length === 0 ? (
            <View style={styles.inquiriesEmpty}>
              <Text style={styles.inquiriesEmptyText}>{marketplaceChatsError}</Text>
              <TouchableOpacity onPress={loadMarketplaceChats} style={styles.inquiriesRetry}>
                <Text style={styles.inquiriesRetryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : marketplaceChats.length ? (
            <>
              {marketplaceChats.slice(0, 3).map(renderMarketplaceChat)}
              {marketplaceChats.length > 3 && (
                <TouchableOpacity onPress={openMarketplaceChatList} style={styles.inquiriesViewAll}>
                  <Text style={styles.inquiriesViewAllText}>View all {marketplaceChats.length} conversations</Text>
                  <Feather name="arrow-right" size={15} color="#1B4D3E" />
                </TouchableOpacity>
              )}
            </>
          ) : (
            <View style={styles.inquiriesEmpty}>
              <Feather name="message-circle" size={22} color="#71917E" />
              <Text style={styles.inquiriesEmptyText}>No buyers have messaged about your products yet.</Text>
            </View>
          )}
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{statusCounts.all}</Text>
            <Text style={styles.summaryLabel}>Total listings</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: '#237A4B' }]}>{statusCounts.available}</Text>
            <Text style={styles.summaryLabel}>Available</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: '#A26813' }]}>{statusCounts.sold}</Text>
            <Text style={styles.summaryLabel}>Sold</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Manage products</Text>
            <Text style={styles.sectionSubtitle}>Update prices, stock, and availability.</Text>
          </View>
          <TouchableOpacity onPress={loadListings} disabled={loading} style={styles.refreshButton}>
            <Feather name="refresh-cw" size={17} color="#315B49" />
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {[
            { value: 'all', label: 'All' },
            { value: 'available', label: 'Available' },
            { value: 'sold', label: 'Sold' },
            { value: 'inactive', label: 'Paused' },
          ].map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[styles.filterChip, filter === option.value && styles.filterChipActive]}
              onPress={() => setFilter(option.value)}
            >
              <Text style={[styles.filterText, filter === option.value && styles.filterTextActive]}>
                {option.label} ({statusCounts[option.value]})
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#1B4D3E" />
            <Text style={styles.loadingText}>Loading your listings...</Text>
          </View>
        ) : visibleListings.length ? (
          visibleListings.map(renderListing)
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Feather name={filter === 'all' ? 'shopping-bag' : 'filter'} size={26} color="#4F8066" />
            </View>
            <Text style={styles.emptyTitle}>{filter === 'all' ? 'No listings yet' : `No ${filter} listings`}</Text>
            <Text style={styles.emptySubtitle}>
              {filter === 'all' ? 'Add your first pepper product or farm-related item.' : 'Try another status filter or update a listing.'}
            </Text>
            {filter === 'all' && (
              <TouchableOpacity
                style={styles.emptyCreateButton}
                onPress={openCreateForm}
                disabled={loadingAddress}
              >
                <Text style={styles.emptyCreateText}>Create your first listing</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        <View style={{ height: 30 }} />
      </ScrollView>

      <Modal
        visible={formVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFormVisible(false)}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalEyebrow}>{editingListing ? 'UPDATE ITEM' : 'SELL ON PIPERSMART'}</Text>
              <Text style={styles.modalTitle}>{editingListing ? 'Edit listing' : 'New listing'}</Text>
            </View>
            <TouchableOpacity style={styles.modalClose} onPress={() => setFormVisible(false)}>
              <Feather name="x" size={21} color="#315B49" />
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.photoSection}>
              <View style={styles.photoSectionHeader}>
                <Text style={styles.fieldLabel}>Product photos</Text>
                <Text style={styles.photoCount}>{existingImages.length + newImages.length}/5</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.photoStrip}
              >
                {existingImages.map((photo, index) => (
                  <View key={`existing-${photo.public_id || index}`} style={styles.photoThumbWrap}>
                    <Image source={{ uri: photo.url }} style={styles.photoThumb} />
                    <TouchableOpacity
                      style={styles.removePhotoButton}
                      onPress={() => setExistingImages((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                    >
                      <Feather name="x" size={13} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
                {newImages.map((photo, index) => (
                  <View key={`new-${photo.uri}`} style={styles.photoThumbWrap}>
                    <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                    <TouchableOpacity
                      style={styles.removePhotoButton}
                      onPress={() => setNewImages((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                    >
                      <Feather name="x" size={13} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
                {existingImages.length + newImages.length < 5 && (
                  <TouchableOpacity style={styles.addPhotoButton} onPress={pickImages} activeOpacity={0.8}>
                    <Feather name="plus" size={22} color="#4F8066" />
                    <Text style={styles.addPhotoText}>Add photos</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            </View>

            <Text style={styles.fieldLabel}>Category</Text>
            <View style={styles.categoryGrid}>
              {categoryOptions.map((option) => {
                const selected = form.category === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                    onPress={() => {
                      const units = priceUnitOptionsByCategory[option.value] || ['kg', 'pcs'];
                      setForm((current) => ({
                        ...current,
                        category: option.value,
                        priceUnit: units.includes(current.priceUnit) ? current.priceUnit : units[0],
                      }));
                    }}
                  >
                    <Text style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Listing title</Text>
            <TextInput
              style={styles.input}
              value={form.title}
              onChangeText={(title) => setForm((current) => ({ ...current, title }))}
              placeholder="e.g. Premium dried black pepper"
              maxLength={100}
            />

            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={form.description}
              onChangeText={(description) => setForm((current) => ({ ...current, description }))}
              placeholder="Describe quality, variety, or other useful details"
              multiline
              maxLength={1500}
              textAlignVertical="top"
            />

            <Text style={styles.fieldLabel}>Price</Text>
            <TextInput
              style={styles.input}
              value={form.price}
              onChangeText={(price) => setForm((current) => ({ ...current, price }))}
              placeholder="Amount"
              keyboardType="decimal-pad"
            />
            <Text style={styles.fieldLabel}>Price per</Text>
            <View style={styles.priceUnitOptions}>
              {(priceUnitOptionsByCategory[form.category] || ['kg', 'pcs']).map((unit) => {
                const selected = form.priceUnit === unit;
                return (
                  <TouchableOpacity
                    key={unit}
                    style={[styles.priceUnitOption, selected && styles.priceUnitOptionSelected]}
                    onPress={() => setForm((current) => ({ ...current, priceUnit: unit }))}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.priceUnitOptionText, selected && styles.priceUnitOptionTextSelected]}>
                      {priceUnitLabels[unit]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Available quantity</Text>
            <TextInput
              style={styles.input}
              value={form.quantity}
              onChangeText={(quantity) => setForm((current) => ({ ...current, quantity }))}
              placeholder="Enter quantity"
              keyboardType="decimal-pad"
            />

            <Text style={styles.fieldLabel}>Location</Text>
            <TextInput
              style={styles.input}
              value={form.location}
              onChangeText={(location) => setForm((current) => ({ ...current, location }))}
              placeholder="Enter item location"
              maxLength={120}
            />
            <Text style={styles.locationHint}>
              Prefilled from your profile address. You can edit it if the item is located elsewhere.
            </Text>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={saveListing}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>{editingListing ? 'Save changes' : 'Publish listing'}</Text>
                </>
              )}
            </TouchableOpacity>
            <View style={{ height: 25 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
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
    fontSize: 12,
    lineHeight: 18,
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
    fontSize: 15,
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
    fontSize: 12,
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
    fontSize: 16,
    fontWeight: '800',
  },
  inquiriesSubtitle: {
    color: '#718179',
    fontSize: 10,
    lineHeight: 15,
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
    fontSize: 12,
    fontWeight: '800',
  },
  inquiryListingTitle: {
    color: '#4C8064',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  inquiryLastMessage: {
    color: '#718179',
    fontSize: 10,
    marginTop: 3,
  },
  inquiryRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  inquiryTime: {
    color: '#87958D',
    fontSize: 9,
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
    fontSize: 10,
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
    fontSize: 11,
    lineHeight: 16,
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
    fontSize: 11,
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
    fontSize: 11,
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
    fontSize: 10,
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
    fontSize: 11,
    marginTop: 3,
  },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E6F1EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: {
    gap: 8,
    paddingBottom: 13,
  },
  filterChip: {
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
    fontSize: 11,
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
    height: 190,
    borderRadius: 13,
    backgroundColor: '#EAF4EF',
    resizeMode: 'cover',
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
  },
  listingInfo: {
    marginBottom: 10,
  },
  categoryText: {
    color: '#4C8064',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 3,
  },
  listingTitle: {
    color: '#173F32',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 5,
  },
  priceText: {
    color: '#16804E',
    fontSize: 14,
    fontWeight: '800',
  },
  listingDescription: {
    color: '#63756C',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  listingMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  metaText: {
    color: '#6D8075',
    flex: 1,
    fontSize: 11,
  },
  statusChoices: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 11,
  },
  statusChoice: {
    minHeight: 31,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2EAE5',
    borderRadius: 18,
    paddingHorizontal: 9,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusChoiceText: {
    color: '#65766D',
    fontSize: 10,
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
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: '#EAF4EF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  editButtonText: {
    color: '#1B4D3E',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: '#FFF0EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteButtonText: {
    color: '#B7463E',
    fontSize: 12,
    fontWeight: '700',
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: 45,
  },
  loadingText: {
    color: '#718179',
    fontSize: 12,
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
    fontSize: 11,
    fontWeight: '700',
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
    fontSize: 10,
    fontWeight: '600',
  },
  fieldLabel: {
    color: '#264E3D',
    fontSize: 12,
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
    fontSize: 11,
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
    fontSize: 11,
    fontWeight: '700',
  },
  priceUnitOptionTextSelected: {
    color: '#1B4D3E',
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    color: '#173F32',
    fontSize: 13,
    paddingHorizontal: 12,
    marginBottom: 13,
  },
  multilineInput: {
    minHeight: 92,
    paddingTop: 12,
  },
  locationHint: {
    color: '#718179',
    fontSize: 10,
    lineHeight: 15,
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
    fontSize: 14,
    fontWeight: '800',
  },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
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
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import MobileHeader from '../../shared/MobileHeader';
import Notepad from '../../shared/Notepad';
import { getToken, getUser, logout } from '../../utils/helpers';

const categories = [
  { value: 'all', label: 'All items' },
  { value: 'black-pepper', label: 'Black pepper' },
  { value: 'peppercorn', label: 'Peppercorn' },
  { value: 'farming-supplies', label: 'Farm supplies' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'services', label: 'Services' },
  { value: 'other', label: 'Other' },
];

const screenWidth = Dimensions.get('window').width;
const galleryWidth = screenWidth - 32;

const getPhotos = (listing) => (
  Array.isArray(listing.images) && listing.images.length
    ? listing.images
    : listing.image?.url
      ? [listing.image]
      : []
);

const formatPrice = (price) => Number(price || 0).toLocaleString('en-PH');
const categoryLabel = (category) => (
  category === 'seedlings'
    ? 'Peppercorn'
    : categories.find((item) => item.value === category)?.label || 'Other'
);

export default function MarketplaceBrowseScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [listings, setListings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [contactingSeller, setContactingSeller] = useState(false);
  const [selectedListing, setSelectedListing] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;
  const galleryRef = useRef(null);
  const requestId = useRef(0);

  useEffect(() => {
    getUser().then(setUser);
  }, []);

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

  const loadListings = useCallback(async (page = 1, replace = true) => {
    const request = ++requestId.current;
    if (replace) {
      setLoading(true);
      setLoadError('');
    } else {
      setLoadingMore(true);
    }

    try {
      const token = await getToken();
      const response = await axios.get(`${BACKEND_URL}/api/v1/marketplace/listings`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        params: {
          page,
          limit: 20,
          search: search.trim() || undefined,
          category: category === 'all' ? undefined : category,
        },
        timeout: 15000,
      });
      if (request !== requestId.current) return;
      const result = response.data.listings || [];
      setListings((current) => replace ? result : [...current, ...result]);
      setPagination(response.data.pagination || { page, pages: page });
    } catch (error) {
      if (request !== requestId.current) return;
      console.error('Could not load marketplace listings:', error.response?.data || error.message);
      setLoadError(error.response?.data?.message || error.message || 'Could not load marketplace listings.');
    } finally {
      if (request === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [category, search]);

  useEffect(() => {
    const timer = setTimeout(() => loadListings(1, true), 300);
    return () => clearTimeout(timer);
  }, [loadListings]);

  const openListing = (listing) => {
    setGalleryIndex(0);
    setSelectedListing(listing);
    requestAnimationFrame(() => galleryRef.current?.scrollTo({ x: 0, animated: false }));
  };

  const contactSeller = async () => {
    const token = await getToken();
    const currentUser = await getUser();
    if (!token || !currentUser) {
      Alert.alert(
        'Login required',
        'Please log in or create an account before contacting a seller or placing an order.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Login', onPress: () => navigation.navigate('Login') },
          { text: 'Create account', onPress: () => navigation.navigate('Register') },
        ]
      );
      return;
    }
    if (currentUser.role !== 'buyer') {
      Alert.alert(
        'Buyer account required',
        'Only buyer accounts can contact sellers and place marketplace orders.'
      );
      return;
    }

    if (!selectedListing?.seller?._id) {
      Alert.alert('Seller unavailable', 'Seller details are not available for this listing.');
      return;
    }

    setContactingSeller(true);
    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/v1/marketplace/listings/${selectedListing._id}/contact`,
        {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
      );
      if (!response.data?.data?._id) {
        throw new Error('The seller conversation could not be opened.');
      }
      const photos = getPhotos(selectedListing);
      setSelectedListing(null);
      navigation.navigate('Messenger', {
        marketplaceChat: response.data.data,
        marketplaceSeller: selectedListing.seller,
        marketplaceListing: {
          _id: selectedListing._id,
          title: selectedListing.title,
          price: selectedListing.price,
          priceUnit: selectedListing.priceUnit,
          imageUrl: photos[0]?.url || '',
        },
        marketplaceContactRequestId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      });
    } catch (error) {
      console.error('Could not open seller conversation:', error.response?.data || error.message);
      Alert.alert('Could not contact seller', error.response?.data?.message || error.message || 'Please try again.');
    } finally {
      setContactingSeller(false);
    }
  };

  const renderListing = (listing) => {
    const photos = getPhotos(listing);
    return (
      <TouchableOpacity
        key={listing._id}
        style={styles.productCard}
        onPress={() => openListing(listing)}
        activeOpacity={0.85}
      >
        <View style={styles.productImageWrap}>
          {photos[0]?.url ? (
            <Image source={{ uri: photos[0].url }} style={styles.productImage} />
          ) : (
            <View style={styles.productImagePlaceholder}>
              <Feather name="package" size={27} color="#54816A" />
            </View>
          )}
          {photos.length > 1 && (
            <View style={styles.photoCountBadge}>
              <Feather name="image" size={11} color="#FFFFFF" />
              <Text style={styles.photoCountBadgeText}>{photos.length}</Text>
            </View>
          )}
        </View>
        <View style={styles.productInfo}>
          <Text style={styles.productCategory} numberOfLines={1}>
            {categoryLabel(listing.category)}
          </Text>
          <Text style={styles.productTitle} numberOfLines={2}>{listing.title}</Text>
          <Text style={styles.productPrice}>
            ₱{formatPrice(listing.price)} <Text style={styles.priceUnit}>/ {listing.priceUnit}</Text>
          </Text>
          <View style={styles.productLocation}>
            <Feather name="map-pin" size={11} color="#76867C" />
            <Text style={styles.productLocationText} numberOfLines={1}>{listing.location}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const rows = [];
  for (let index = 0; index < listings.length; index += 2) {
    rows.push(listings.slice(index, index + 2));
  }
  const detailPhotos = selectedListing ? getPhotos(selectedListing) : [];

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
          <View style={styles.heroIcon}>
            <Feather name="shopping-bag" size={23} color="#FFFFFF" />
          </View>
          <Text style={styles.eyebrow}>PIPERSMART MARKETPLACE</Text>
          <Text style={styles.heroTitle}>Find what your farm needs</Text>
          <Text style={styles.heroSubtitle}>
            Browse black pepper, peppercorn, equipment, and supplies from the community.
          </Text>
        </View>

        <View style={styles.searchBox}>
          <Feather name="search" size={18} color="#718179" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search products or locations"
            placeholderTextColor="#95A39B"
            style={styles.searchInput}
            returnKeyType="search"
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Clear search">
              <Feather name="x-circle" size={17} color="#82948A" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
        >
          {categories.map((item) => (
            <TouchableOpacity
              key={item.value}
              onPress={() => setCategory(item.value)}
              style={[styles.categoryChip, category === item.value && styles.categoryChipActive]}
            >
              <Text style={[styles.categoryChipText, category === item.value && styles.categoryChipTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Available items</Text>
            <Text style={styles.sectionSubtitle}>Tap a listing to view all its photos and details.</Text>
          </View>
          <TouchableOpacity
            onPress={() => loadListings(1, true)}
            disabled={loading}
            style={styles.refreshButton}
            accessibilityLabel="Refresh listings"
          >
            <Feather name="refresh-cw" size={16} color="#315B49" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#198754" />
            <Text style={styles.stateText}>Finding available items...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.stateCard}>
            <Feather name="alert-circle" size={27} color="#B7463E" />
            <Text style={styles.stateTitle}>Marketplace unavailable</Text>
            <Text style={styles.stateText}>{loadError}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => loadListings(1, true)}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : listings.length ? (
          <>
            {rows.map((row, index) => (
              <View key={`row-${index}`} style={styles.productRow}>
                {row.map(renderListing)}
                {row.length === 1 && <View style={styles.productCardSpacer} />}
              </View>
            ))}
            {pagination.page < pagination.pages && (
              <TouchableOpacity
                style={styles.loadMoreButton}
                onPress={() => loadListings(pagination.page + 1, false)}
                disabled={loadingMore}
              >
                {loadingMore
                  ? <ActivityIndicator color="#1B4D3E" />
                  : <Text style={styles.loadMoreText}>Show more items</Text>}
              </TouchableOpacity>
            )}
          </>
        ) : (
          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}>
              <Feather name="search" size={25} color="#54816A" />
            </View>
            <Text style={styles.stateTitle}>No matching items</Text>
            <Text style={styles.stateText}>Try another search or category. New seller listings will appear here.</Text>
          </View>
        )}
        <View style={styles.bottomSpace} />
      </ScrollView>

      <Notepad />

      <Modal
        visible={!!selectedListing}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedListing(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailSheet}>
            <View style={styles.detailHeader}>
              <View style={styles.detailHandle} />
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setSelectedListing(null)}
                accessibilityLabel="Close listing details"
              >
                <Feather name="x" size={20} color="#315B49" />
              </TouchableOpacity>
            </View>
            {selectedListing && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.detailContent}>
                <View style={styles.galleryFrame}>
                  {detailPhotos.length ? (
                    <>
                      <ScrollView
                        ref={galleryRef}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={(event) => {
                          setGalleryIndex(Math.round(event.nativeEvent.contentOffset.x / galleryWidth));
                        }}
                      >
                        {detailPhotos.map((photo, index) => (
                          <Image
                            key={`${photo.public_id || photo.url}-${index}`}
                            source={{ uri: photo.url }}
                            style={styles.detailImage}
                          />
                        ))}
                      </ScrollView>
                      {detailPhotos.length > 1 && (
                        <View style={styles.galleryCount}>
                          <Text style={styles.galleryCountText}>{galleryIndex + 1} / {detailPhotos.length}</Text>
                        </View>
                      )}
                    </>
                  ) : (
                    <View style={styles.detailImagePlaceholder}>
                      <Feather name="package" size={36} color="#54816A" />
                    </View>
                  )}
                </View>
                {detailPhotos.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.detailThumbnails}
                  >
                    {detailPhotos.map((photo, index) => (
                      <TouchableOpacity
                        key={`${photo.public_id || photo.url}-thumb-${index}`}
                        onPress={() => {
                          galleryRef.current?.scrollTo({ x: galleryWidth * index, animated: true });
                          setGalleryIndex(index);
                        }}
                        activeOpacity={0.8}
                      >
                        <Image
                          source={{ uri: photo.url }}
                          style={[styles.detailThumbnail, galleryIndex === index && styles.detailThumbnailActive]}
                        />
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
                <Text style={styles.detailCategory}>
                  {categoryLabel(selectedListing.category)}
                </Text>
                <Text style={styles.detailTitle}>{selectedListing.title}</Text>
                <Text style={styles.detailPrice}>
                  ₱{formatPrice(selectedListing.price)} <Text style={styles.detailPriceUnit}>/ {selectedListing.priceUnit}</Text>
                </Text>
                <View style={styles.detailFacts}>
                  <View style={styles.factPill}>
                    <Feather name="box" size={14} color="#397151" />
                    <Text style={styles.factText}>{selectedListing.quantity} available</Text>
                  </View>
                  <View style={styles.factPill}>
                    <Feather name="map-pin" size={14} color="#397151" />
                    <Text style={styles.factText}>{selectedListing.location}</Text>
                  </View>
                </View>
                <Text style={styles.detailSectionTitle}>About this item</Text>
                <Text style={styles.detailDescription}>{selectedListing.description}</Text>
                <View style={styles.sellerCard}>
                  <View style={styles.sellerIcon}>
                    <Feather name="user" size={18} color="#397151" />
                  </View>
                  <View style={styles.sellerInfo}>
                    <Text style={styles.sellerLabel}>Listed by</Text>
                    <Text style={styles.sellerName}>{selectedListing.seller?.name || 'PiperSmart seller'}</Text>
                  </View>
                </View>
                {user?.role === 'buyer' ? (
                  <TouchableOpacity
                    style={styles.contactButton}
                    onPress={contactSeller}
                    disabled={contactingSeller}
                    activeOpacity={0.85}
                  >
                    {contactingSeller ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <>
                        <Feather name="message-circle" size={17} color="#FFFFFF" />
                        <Text style={styles.contactButtonText}>Chat with farmer</Text>
                      </>
                    )}
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.contactButton}
                    onPress={contactSeller}
                    activeOpacity={0.85}
                  >
                    <Feather name="lock" size={17} color="#FFFFFF" />
                    <Text style={styles.contactButtonText}>
                      {user ? 'Buyer account required' : 'Log in to order'}
                    </Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            )}
          </View>
        </View>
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
    paddingBottom: 28,
  },
  hero: {
    backgroundColor: '#0E3B2E',
    borderRadius: 20,
    padding: 19,
    marginBottom: 15,
  },
  heroIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  eyebrow: {
    color: '#B9D7C8',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginBottom: 5,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 5,
  },
  heroSubtitle: {
    color: '#E0ECE5',
    fontSize: 12,
    lineHeight: 18,
  },
  searchBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderRadius: 13,
    paddingHorizontal: 13,
    gap: 9,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#173F32',
    fontSize: 12,
    paddingVertical: 10,
  },
  categoryList: {
    gap: 8,
    paddingBottom: 17,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: '#DDE7E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  categoryChipActive: {
    borderColor: '#1B4D3E',
    backgroundColor: '#1B4D3E',
  },
  categoryChipText: {
    color: '#5D7066',
    fontSize: 10,
    fontWeight: '700',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#173F32',
    fontSize: 17,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: '#718179',
    fontSize: 10,
    marginTop: 3,
  },
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  productCard: {
    width: '48.5%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 15,
  },
  productCardSpacer: {
    width: '48.5%',
  },
  productImageWrap: {
    height: 132,
    backgroundColor: '#EAF4EF',
  },
  productImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  productImagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCountBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14,59,46,0.88)',
    borderRadius: 11,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  photoCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  productInfo: {
    padding: 10,
  },
  productCategory: {
    color: '#4C8064',
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 4,
  },
  productTitle: {
    minHeight: 36,
    color: '#173F32',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
    marginBottom: 5,
  },
  productPrice: {
    color: '#16804E',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 7,
  },
  priceUnit: {
    color: '#698075',
    fontSize: 9,
    fontWeight: '600',
  },
  productLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  productLocationText: {
    flex: 1,
    color: '#76867C',
    fontSize: 9,
  },
  stateCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 17,
    padding: 23,
    marginTop: 2,
  },
  stateText: {
    color: '#718179',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 8,
  },
  stateTitle: {
    color: '#173F32',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 9,
  },
  retryButton: {
    backgroundColor: '#EAF4EF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 13,
  },
  retryButtonText: {
    color: '#1B4D3E',
    fontSize: 11,
    fontWeight: '800',
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF4EF',
  },
  loadMoreButton: {
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C9DCCF',
    borderRadius: 12,
    marginTop: 5,
  },
  loadMoreText: {
    color: '#1B4D3E',
    fontSize: 12,
    fontWeight: '700',
  },
  bottomSpace: {
    height: 45,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(12,31,22,0.5)',
  },
  detailSheet: {
    height: '88%',
    maxHeight: '94%',
    backgroundColor: '#F5F8F6',
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    overflow: 'hidden',
  },
  detailHeader: {
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailHandle: {
    width: 39,
    height: 4,
    borderRadius: 3,
    backgroundColor: '#C9D7CE',
  },
  closeButton: {
    position: 'absolute',
    right: 15,
    top: 7,
    width: 31,
    height: 31,
    borderRadius: 11,
    backgroundColor: '#E7F0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailContent: {
    paddingHorizontal: 16,
    paddingBottom: 26,
  },
  galleryFrame: {
    height: 230,
    backgroundColor: '#EAF4EF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  detailImage: {
    width: galleryWidth,
    height: 230,
    resizeMode: 'cover',
  },
  detailImagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryCount: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(14,59,46,0.88)',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  galleryCountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  detailThumbnails: {
    gap: 8,
    paddingTop: 9,
    paddingBottom: 3,
  },
  detailThumbnail: {
    width: 54,
    height: 46,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 9,
    backgroundColor: '#EAF4EF',
  },
  detailThumbnailActive: {
    borderColor: '#198754',
  },
  detailCategory: {
    color: '#4C8064',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 15,
    marginBottom: 4,
  },
  detailTitle: {
    color: '#173F32',
    fontSize: 21,
    fontWeight: '800',
  },
  detailPrice: {
    color: '#16804E',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 5,
  },
  detailPriceUnit: {
    color: '#698075',
    fontSize: 12,
    fontWeight: '600',
  },
  detailFacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 13,
  },
  factPill: {
    minHeight: 33,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 17,
    backgroundColor: '#E8F2EB',
    paddingHorizontal: 10,
  },
  factText: {
    color: '#3E5F4A',
    fontSize: 10,
    fontWeight: '700',
  },
  detailSectionTitle: {
    color: '#173F32',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 18,
    marginBottom: 5,
  },
  detailDescription: {
    color: '#62746A',
    fontSize: 12,
    lineHeight: 19,
  },
  sellerCard: {
    minHeight: 59,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E9E4',
    borderRadius: 13,
    paddingHorizontal: 11,
    marginTop: 17,
  },
  sellerIcon: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF4EF',
  },
  sellerInfo: {
    flex: 1,
    marginLeft: 9,
  },
  sellerLabel: {
    color: '#819087',
    fontSize: 9,
    marginBottom: 3,
  },
  sellerName: {
    color: '#173F32',
    fontSize: 12,
    fontWeight: '800',
  },
  contactButton: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#198754',
    borderRadius: 13,
    marginTop: 12,
  },
  contactButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

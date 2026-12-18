import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUser, onAuthChange } from '../Components/utils/helpers';

const PREFERENCES_KEY_PREFIX = 'pipersmart:preferences:';
const DEFAULT_PREFERENCES = {
  language: 'en',
  theme: 'light',
  fontSize: 'medium',
};

const COPY = {
  en: {
    settings: 'Settings',
    language: 'Language',
    languageDescription: 'Choose the language used for PiperSmart.',
    english: 'English',
    tagalog: 'Tagalog',
    appearance: 'Appearance',
    appearanceDescription: 'Choose how PiperSmart looks on this device.',
    light: 'Light',
    dark: 'Dark',
    fontSize: 'Font size',
    fontDescription: 'Adjust the size of text throughout the app.',
    small: 'Small',
    medium: 'Medium',
    large: 'Large',
    preview: 'Text preview',
    previewText: 'This is how app text will appear.',
    farmer: 'Farmer',
    buyer: 'Buyer',
    goodMorning: 'Good morning',
    goodAfternoon: 'Good afternoon',
    goodEvening: 'Good evening',
    welcome: 'Welcome',
    farmAtGlance: 'Your farm, at a glance.',
    exploreToday: 'What would you like to explore today?',
    cropAnalysis: 'Crop analysis',
    chooseCrop: 'Choose what you want to check',
    peppercornAnalysis: 'Peppercorn Analysis',
    checkMaturity: 'Check peppercorn maturity',
    leafDisease: 'Leaf Disease',
    checkLeafDisease: 'Check a leaf for signs of disease',
    quickAccess: 'Quick access',
    browseMarketplace: 'Browse Marketplace',
    pepperSupplies: 'Pepper, seedlings, and farming supplies',
    farmMap: 'Farm Map',
    communityForum: 'Community Forum',
    marketplace: 'Marketplace',
    messages: 'Messages',
    weather: 'Weather',
    piperBot: 'PiperBot',
    knowledge: 'Piper Knowledge',
    recentActivities: 'Recent Activities',
    contactUs: 'Contact Us',
    aboutUs: 'About Us',
    profile: 'Profile',
    logout: 'Logout',
    more: 'More',
    connect: 'CONNECT',
    other: 'OTHER',
    home: 'Home',
    leafDiseaseNav: 'Leaf Disease',
    cropAnalysisNav: 'CROP ANALYSIS',
    farmSection: 'FARM',
    allItems: 'All items',
    savedForecast: 'Saved forecast',
    tapToRetry: 'Tap to retry',
    locating: 'Locating...',
    yourLocation: 'Your location',
    allowLocation: 'Allow location access to see local weather.',
    enableLocationSettings: 'Enable location access in app settings.',
    localWeather: 'Tap to get local weather',
    refreshWeather: 'Refresh weather for your location',
    loading: 'Loading...',
    search: 'Search',
    cancel: 'Cancel',
    login: 'Login',
    loginRequired: 'Login Required',
    pleaseLogin: 'Please log in to access this feature.',
    menu: 'Menu',
    alerts: 'Alerts',
    signUp: 'Sign up',
    notifications: 'Notifications',
    all: 'All',
    unread: 'Unread',
    noNotifications: 'No notifications',
    createAccount: 'Create account',
    logoutConfirm: 'Are you sure you want to logout?',
    community: 'Community',
    knowledgeShort: 'Knowledge',
    farmerMarketplace: 'FARMER MARKETPLACE',
    yourListings: 'Your listings',
    listingsDescription: 'Create and manage what you offer to the pepper community.',
    createListing: 'Create a listing',
    browseItems: 'Browse available items',
    productMessages: 'Product messages',
    buyerMessages: 'Buyers who have messaged you about your listings.',
    tryAgain: 'Try again',
    conversations: 'conversations',
    noBuyerMessages: 'No buyers have messaged about your products yet.',
    totalListings: 'Total listings',
    available: 'Available',
    sold: 'Sold',
    manageProducts: 'Manage products',
    updateStock: 'Update prices, stock, and availability.',
    loadingListings: 'Loading your listings...',
    createFirstListing: 'Create your first listing',
    productPhotos: 'Product photos',
    addPhotos: 'Add photos',
    category: 'Category',
    listingTitle: 'Listing title',
    description: 'Description',
    price: 'Price',
    pricePer: 'Price per',
    availableQuantity: 'Available quantity',
    location: 'Location',
    edit: 'Edit',
    delete: 'Delete',
    paused: 'Paused',
    browse: 'Browse',
    blackPepper: 'Black pepper',
    peppercorn: 'Peppercorn',
    farmSupplies: 'Farm supplies',
    equipment: 'Equipment',
    services: 'Services',
    searchProducts: 'Search products',
    findFarmNeeds: 'Find what your farm needs',
    availableItems: 'Available items',
    listingPhotosDetails: 'Tap a listing to view all its photos and details.',
    findingItems: 'Finding available items...',
    marketplaceUnavailable: 'Marketplace unavailable',
    showMoreItems: 'Show more items',
    noMatchingItems: 'No matching items',
    tryAnotherSearch: 'Try another search or category.',
    newSellerListings: 'New seller listings will appear here.',
    marketplaceEmptyHint: 'Try another search or category. New seller listings will appear here.',
    aboutThisItem: 'About this item',
    listedBy: 'Listed by',
    chatWithFarmer: 'Chat with farmer',
    viewAll: 'View all',
    fieldNotes: 'Field Notes',
    myNotepad: 'My Notepad',
    savedNote: 'saved note',
    savedNotes: 'saved notes',
    noteTitle: 'Note title',
    writeNote: 'Write your note here...',
    saving: 'Saving...',
    update: 'Update',
    addNote: 'Add Note',
    noNotesYet: 'No notes yet',
    addFirstNote: 'Add your first field note above.',
    noAdditionalDetails: 'No additional details',
    required: 'Required',
    pleaseEnterNoteTitle: 'Please enter a title for your note',
    error: 'Error',
    failedToSaveNote: 'Failed to save note',
    deleteNote: 'Delete Note',
    confirmDeleteNote: 'Are you sure you want to delete this note?',
    emailAddress: 'Email Address',
    password: 'Password',
    fullName: 'Full Name',
    confirmPassword: 'Confirm Password',
  },
  tagalog: {
    settings: 'Mga Setting',
    language: 'Wika',
    languageDescription: 'Piliin ang wikang gagamitin sa PiperSmart.',
    english: 'English',
    tagalog: 'Tagalog',
    appearance: 'Itsura',
    appearanceDescription: 'Piliin kung paano lilitaw ang PiperSmart sa device na ito.',
    light: 'Maliwanag',
    dark: 'Madilim',
    fontSize: 'Laki ng titik',
    fontDescription: 'Ayusin ang laki ng teksto sa buong app.',
    small: 'Maliit',
    medium: 'Katamtaman',
    large: 'Malaki',
    preview: 'Pasilip sa teksto',
    previewText: 'Ganito lilitaw ang teksto sa app.',
    farmer: 'Magsasaka',
    buyer: 'Mamimili',
    goodMorning: 'Magandang umaga',
    goodAfternoon: 'Magandang hapon',
    goodEvening: 'Magandang gabi',
    welcome: 'Maligayang pagdating',
    farmAtGlance: 'Ang iyong sakahan, sa isang tingin.',
    exploreToday: 'Ano ang nais mong tingnan ngayon?',
    cropAnalysis: 'Pagsusuri ng pananim',
    chooseCrop: 'Piliin ang nais mong suriin',
    peppercornAnalysis: 'Pagsusuri ng paminta',
    checkMaturity: 'Suriin ang pagkahinog ng paminta',
    leafDisease: 'Sakit ng dahon',
    checkLeafDisease: 'Suriin kung may sakit ang dahon',
    quickAccess: 'Mabilisang access',
    browseMarketplace: 'Tingnan ang Marketplace',
    pepperSupplies: 'Paminta, punla, at kagamitan sa pagsasaka',
    farmMap: 'Mapa ng sakahan',
    communityForum: 'Talakayan ng komunidad',
    marketplace: 'Marketplace',
    messages: 'Mga mensahe',
    weather: 'Panahon',
    piperBot: 'PiperBot',
    knowledge: 'Kaalaman sa Piper',
    recentActivities: 'Mga kamakailang aktibidad',
    contactUs: 'Makipag-ugnayan',
    aboutUs: 'Tungkol sa amin',
    profile: 'Profile',
    logout: 'Mag-log out',
    more: 'Higit pa',
    connect: 'KUMONEKTA',
    other: 'IBA PA',
    home: 'Home',
    leafDiseaseNav: 'Sakit ng dahon',
    cropAnalysisNav: 'PAGSUSURI NG PANANIM',
    farmSection: 'SAKAHAN',
    allItems: 'Lahat ng produkto',
    savedForecast: 'Naka-save na taya',
    tapToRetry: 'Pindutin para subukan muli',
    locating: 'Hinahanap ang lokasyon...',
    yourLocation: 'Iyong lokasyon',
    allowLocation: 'Payagan ang lokasyon para makita ang lokal na panahon.',
    enableLocationSettings: 'Paganahin ang lokasyon sa mga setting ng app.',
    localWeather: 'Pindutin para makita ang panahon',
    refreshWeather: 'I-refresh ang panahon sa iyong lokasyon',
    loading: 'Naglo-load...',
    search: 'Maghanap',
    cancel: 'Kanselahin',
    login: 'Mag-log in',
    loginRequired: 'Kailangan mag-log in',
    pleaseLogin: 'Mag-log in para magamit ang feature na ito.',
    menu: 'Menu',
    alerts: 'Mga alerto',
    signUp: 'Mag-sign up',
    notifications: 'Mga abiso',
    all: 'Lahat',
    unread: 'Hindi pa nababasa',
    noNotifications: 'Walang mga abiso',
    createAccount: 'Gumawa ng account',
    logoutConfirm: 'Sigurado ka bang gusto mong mag-log out?',
    community: 'Komunidad',
    knowledgeShort: 'Kaalaman',
    farmerMarketplace: 'MARKETPLACE NG MAGSASAKA',
    yourListings: 'Iyong mga listahan',
    listingsDescription: 'Gumawa at pamahalaan ang mga produktong iniaalok mo sa komunidad ng paminta.',
    createListing: 'Gumawa ng listahan',
    browseItems: 'Tingnan ang mga produkto',
    productMessages: 'Mga mensahe tungkol sa produkto',
    buyerMessages: 'Mga mamimiling nag-message tungkol sa iyong mga listahan.',
    tryAgain: 'Subukan muli',
    conversations: 'mga usapan',
    noBuyerMessages: 'Wala pang mamimiling nag-message tungkol sa iyong mga produkto.',
    totalListings: 'Kabuuang listahan',
    available: 'Available',
    sold: 'Naibenta',
    manageProducts: 'Pamahalaan ang mga produkto',
    updateStock: 'I-update ang presyo, stock, at availability.',
    loadingListings: 'Naglo-load ang iyong mga listahan...',
    createFirstListing: 'Gumawa ng unang listahan',
    productPhotos: 'Mga larawan ng produkto',
    addPhotos: 'Magdagdag ng larawan',
    category: 'Kategorya',
    listingTitle: 'Pamagat ng listahan',
    description: 'Paglalarawan',
    price: 'Presyo',
    pricePer: 'Presyo kada',
    availableQuantity: 'Dami na available',
    location: 'Lokasyon',
    edit: 'I-edit',
    delete: 'Burahin',
    paused: 'Naka-pause',
    browse: 'Tingnan',
    blackPepper: 'Itim na paminta',
    peppercorn: 'Paminta',
    farmSupplies: 'Gamit sa pagsasaka',
    equipment: 'Kagamitan',
    services: 'Serbisyo',
    searchProducts: 'Maghanap ng produkto',
    findFarmNeeds: 'Hanapin ang kailangan ng iyong sakahan',
    availableItems: 'Mga produktong available',
    listingPhotosDetails: 'Pindutin ang listahan para makita ang lahat ng larawan at detalye.',
    findingItems: 'Hinahanap ang mga available na produkto...',
    marketplaceUnavailable: 'Hindi magamit ang Marketplace',
    showMoreItems: 'Magpakita pa ng produkto',
    noMatchingItems: 'Walang nahanap na tugma',
    tryAnotherSearch: 'Sumubok ng ibang paghahanap o kategorya.',
    newSellerListings: 'Lilitaw dito ang mga bagong listahan ng nagbebenta.',
    marketplaceEmptyHint: 'Sumubok ng ibang paghahanap o kategorya. Lilitaw dito ang mga bagong listahan ng nagbebenta.',
    aboutThisItem: 'Tungkol sa produktong ito',
    listedBy: 'Inilista ni',
    chatWithFarmer: 'Makipag-chat sa magsasaka',
    viewAll: 'Tingnan lahat ng',
    fieldNotes: 'Mga tala sa bukid',
    myNotepad: 'Aking kuwaderno',
    savedNote: 'naka-save na tala',
    savedNotes: 'naka-save na mga tala',
    noteTitle: 'Pamagat ng tala',
    writeNote: 'Isulat ang iyong tala rito...',
    saving: 'Sine-save...',
    update: 'I-update',
    addNote: 'Magdagdag ng tala',
    noNotesYet: 'Wala pang tala',
    addFirstNote: 'Idagdag ang iyong unang tala sa bukid sa itaas.',
    noAdditionalDetails: 'Walang karagdagang detalye',
    required: 'Kailangan',
    pleaseEnterNoteTitle: 'Maglagay ng pamagat para sa iyong tala',
    error: 'Error',
    failedToSaveNote: 'Hindi na-save ang tala',
    deleteNote: 'Burahin ang tala',
    confirmDeleteNote: 'Sigurado ka bang gusto mong burahin ang talang ito?',
    emailAddress: 'Email Address',
    password: 'Password',
    fullName: 'Buong pangalan',
    confirmPassword: 'Kumpirmahin ang password',
  },
};

const getPreferenceScope = (user) => {
  const identity = user?.id || user?._id || user?.email;
  return identity ? String(identity).trim().toLowerCase() : 'guest';
};

const normalizePreferences = (stored) => ({
  language: stored?.language === 'tagalog' ? 'tagalog' : DEFAULT_PREFERENCES.language,
  theme: stored?.theme === 'dark' ? 'dark' : DEFAULT_PREFERENCES.theme,
  fontSize: ['small', 'medium', 'large'].includes(stored?.fontSize)
    ? stored.fontSize
    : DEFAULT_PREFERENCES.fontSize,
});

export const AppPreferencesContext = createContext(null);

export function AppPreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [scope, setScope] = useState('guest');
  const [loaded, setLoaded] = useState(false);
  const scopeRequest = useRef(0);
  const activeScope = useRef('guest');
  const preferencesLoaded = useRef(false);
  const preferencesRef = useRef(DEFAULT_PREFERENCES);
  const storageWrite = useRef(Promise.resolve());

  const loadForUser = useCallback(async (user) => {
    const nextScope = getPreferenceScope(user);
    if (nextScope === activeScope.current && preferencesLoaded.current) return;

    const requestId = ++scopeRequest.current;
    activeScope.current = nextScope;
    preferencesLoaded.current = false;
    preferencesRef.current = DEFAULT_PREFERENCES;
    setScope(nextScope);
    setPreferences(DEFAULT_PREFERENCES);
    setLoaded(false);

    try {
      const stored = await AsyncStorage.getItem(`${PREFERENCES_KEY_PREFIX}${nextScope}`);
      if (requestId !== scopeRequest.current) return;
      if (stored) {
        const nextPreferences = normalizePreferences(JSON.parse(stored));
        preferencesRef.current = nextPreferences;
        setPreferences(nextPreferences);
      }
    } catch (error) {
      if (requestId === scopeRequest.current) {
        console.error(`Could not load preferences for account ${nextScope}:`, error);
      }
    } finally {
      if (requestId === scopeRequest.current) {
        preferencesLoaded.current = true;
        setLoaded(true);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    let authChanged = false;
    const unsubscribe = onAuthChange((user) => {
      authChanged = true;
      loadForUser(user);
    });

    getUser()
      .then((user) => {
        if (active && !authChanged) return loadForUser(user);
        return undefined;
      })
      .catch((error) => {
        if (active) {
          console.error('Could not identify the account for app preferences:', error);
          preferencesLoaded.current = true;
          setLoaded(true);
        }
      });

    return () => {
      active = false;
      scopeRequest.current += 1;
      unsubscribe();
    };
  }, [loadForUser]);

  const persistPreference = useCallback(async (key, value) => {
    if (!loaded) throw new Error('Preferences are still loading.');
    const nextPreferences = { ...preferencesRef.current, [key]: value };
    preferencesRef.current = nextPreferences;
    setPreferences(nextPreferences);
    const storageKey = `${PREFERENCES_KEY_PREFIX}${scope}`;
    const write = storageWrite.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(storageKey, JSON.stringify(nextPreferences)));
    storageWrite.current = write;
    await write;
  }, [loaded, scope]);

  const setLanguage = useCallback((value) => persistPreference('language', value), [persistPreference]);
  const setTheme = useCallback((value) => persistPreference('theme', value), [persistPreference]);
  const setFontSize = useCallback((value) => persistPreference('fontSize', value), [persistPreference]);

  const value = useMemo(() => ({
    ...preferences,
    setLanguage,
    setTheme,
    setFontSize,
    loaded,
    scope,
    textScale: preferences.fontSize === 'small' ? 0.9 : preferences.fontSize === 'large' ? 1.15 : 1,
    colors: preferences.theme === 'dark'
      ? {
          background: '#09251C',
          surface: '#173A2D',
          surfaceAlt: '#102D22',
          border: '#35624D',
          text: '#FFFFFF',
          muted: '#BCD1C4',
          accent: '#79D9A5',
          accentText: '#09251C',
        }
      : {
          background: '#F3F7F4',
          surface: '#FFFFFF',
          surfaceAlt: '#EAF6F0',
          border: '#DDE7E1',
          text: '#0E3B2E',
          muted: '#5A6B63',
          accent: '#2BB673',
          accentText: '#FFFFFF',
        },
    t: (value) => {
      if (typeof value !== 'string') return value;
      const activeCopy = COPY[preferences.language];
      const text = value.trim();
      const prefix = value.slice(0, value.indexOf(text));
      const suffix = value.slice(value.indexOf(text) + text.length);
      if (Object.prototype.hasOwnProperty.call(activeCopy, text)) {
        return `${prefix}${activeCopy[text]}${suffix}`;
      }
      const key = Object.keys(COPY.en).find((candidate) => COPY.en[candidate] === text);
      if (key) return `${prefix}${activeCopy[key]}${suffix}`;
      if (text === text.toUpperCase()) {
        const lowerKey = Object.keys(COPY.en).find(
          (candidate) => COPY.en[candidate].toUpperCase() === text,
        );
        if (lowerKey) return `${prefix}${activeCopy[lowerKey].toUpperCase()}${suffix}`;
      }
      return value;
    },
  }), [preferences, setLanguage, setTheme, setFontSize, loaded, scope]);

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const context = useContext(AppPreferencesContext);
  if (!context) {
    throw new Error('useAppPreferences must be used inside AppPreferencesProvider');
  }
  return context;
}

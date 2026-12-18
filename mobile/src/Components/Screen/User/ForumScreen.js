import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppTextInput from '../../shared/AppTextInput';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  StatusBar,
  Alert,
  Modal,
  TextInput,
  FlatList,
  Image,
  Dimensions,
  Animated,
  PanResponder,
  Platform,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { logout, getUser } from '../../utils/helpers';
import MobileHeader from '../../shared/MobileHeader';

const { width } = Dimensions.get('window');

// Filter options handled via right-side drawer: 'all' or 'friends'

// Bad words list (inappropriate language not allowed in forum)
const BAD_WORDS = [
  'hate', 'kill', 'stupid', 'idiot', 'damn', 'hell', 'crap',
  'racist', 'discrimination', 'sexist', 'slut', 'whore', 'asshole',
  'bastard', 'bitch', 'f***', 'shit', 'piss', 'cock', 'dick',
  'threat', 'threaten', 'rape', 'abuse', 'scam', 'fraud', 'steal',
  'drugs', 'cocaine', 'heroin', 'marijuana', 'meth',
  'suicide', 'kill yourself', 'kys', 'die',
  'spam', 'viagra', 'casino', 'porn', 'xxx',
  'motherfucker', 'douchebag', 'jackass', 'loser', 'retard'
];

const validateContent = (content) => {
  if (!content.trim()) {
    return { isValid: false, message: 'Content cannot be empty' };
  }

  // Check character limit (300 characters max)
  if (content.length > 300) {
    return { isValid: false, message: 'Exceeded 300 characters' };
  }

  // Check for bad words
  const lowerContent = content.toLowerCase();
  const foundBadWords = BAD_WORDS.filter(word => lowerContent.includes(word));
  if (foundBadWords.length > 0) {
    return {
      isValid: false,
      message: `âš ï¸ Inappropriate language detected. Please keep discussions respectful.`
    };
  }

  return { isValid: true, message: 'Your message is ready to post.' };
};

export default function ForumScreen({ navigation, route }) {
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all'); // 'all' or 'friends'
  const [user, setUser] = useState(null);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [threadDetailVisible, setThreadDetailVisible] = useState(false);
  const [selectedThread, setSelectedThread] = useState(null);
  const [threadPosts, setThreadPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadDesc, setNewThreadDesc] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [replyImages, setReplyImages] = useState([]);
  const [newThreadImages, setNewThreadImages] = useState([]);
  const [postingThread, setPostingThread] = useState(false);
  const [postingReply, setPostingReply] = useState(false);
  const [openMenuThreadId, setOpenMenuThreadId] = useState(null);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [selectedThreadForAction, setSelectedThreadForAction] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [activeTab, setActiveTab] = useState('feed');
  const [forumView, setForumView] = useState('basics');
  const [interestedThreads, setInterestedThreads] = useState([]);
  const [uninterestedThreads, setUninterestedThreads] = useState([]);
  const [savedThreads, setSavedThreads] = useState([]);
  const [tabLoading, setTabLoading] = useState({
    interested: false,
    uninterested: false,
    saved: false,
    users: false
  });
  const [likedThreadOverrides, setLikedThreadOverrides] = useState({});
  const [likedPostOverrides, setLikedPostOverrides] = useState({});
  const [allUsers, setAllUsers] = useState([]);
  const [sendingFriendRequest, setSendingFriendRequest] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [toolsModalVisible, setToolsModalVisible] = useState(false);
  const hasLoadedFeedRef = useRef(false);

  // Restore Main Menu Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;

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

  const colors = {
    primary: '#1B4D3E',
    primaryDark: '#0D2818',
    background: '#F8FAF7',
    text: '#1B4D3E',
    textLight: '#5A7A73',
    border: '#D4E5DD',
    success: '#27AE60',
    warning: '#F39C12',
    danger: '#E74C3C',
  };

  const getTimestamp = (item) => {
    if (!item) return 0;
    const raw = item.createdAt || item.updatedAt || item.date || item.timestamp;
    const ts = new Date(raw).getTime();
    return Number.isFinite(ts) ? ts : 0;
  };

  const sortByNewest = (list) => {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => getTimestamp(b) - getTimestamp(a));
  };

  useEffect(() => {
    initializeScreen();
  }, []);

  useEffect(() => {
    if (route?.params?.threadId) {
      const { threadId } = route.params;
      console.log('ðŸ”— Deep linking to thread:', threadId);
      setThreadDetailVisible(true);
      fetchThreadDetail(threadId);
      navigation.setParams({ threadId: null });
    }
  }, [route?.params?.threadId]);

  useEffect(() => {
    fetchFeed();
  }, [filterType]);

  const initializeScreen = async () => {
    try {
      const userData = await getUser();
      setUser(userData);
    } catch (error) {
      console.error('Error initializing forum:', error);
    }
  };

  const handleForumViewChange = (view) => {
    setForumView(view);
    if (view === 'basics') {
      setActiveTab('feed');
      setFilterType('all');
      setSearchQuery('');
      setOpenMenuThreadId(null);
    }
  };

  const handleFabAction = (action) => {
    setToolsModalVisible(false);

    // Perform action
    switch(action) {
      case 'create':
        setCreateModalVisible(true);
        break;
      case 'feed':
        setActiveTab('feed');
        fetchFeed();
        break;
      case 'interested':
        setActiveTab('interested');
        fetchInterestedThreads();
        break;
      case 'uninterested':
        setActiveTab('uninterested');
        fetchUninterestedThreads();
        break;
      case 'saved':
        setActiveTab('saved');
        fetchSavedThreads();
        break;
      case 'users':
        setActiveTab('users');
        fetchAllUsers();
        break;
    }
  };

  const fetchFeed = async (options = {}) => {
    const { showLoader = !hasLoadedFeedRef.current } = options;
    try {
      if (showLoader) {
        setLoading(true);
      }
      console.log('📱 Fetching feed (filterType: ' + filterType + ')');

      const response = await axios.get('/api/v1/forum/feed', {
        params: { filterType },
        timeout: 10000  // 10 second timeout - faster feedback
      });

      console.log('✅ Feed loaded:', response.data?.data?.length, 'items');
      setFeed(sortByNewest(response.data?.data || []));
      hasLoadedFeedRef.current = true;
    } catch (error) {
      console.error('❌ Error fetching feed:', error.message);
      if (user) {
        Alert.alert('Error', 'Failed to load feed');
      }
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  };

  const fetchThreadDetail = async (threadId, retryCount = 0) => {
    try {
      setLoadingPosts(true);
      console.log('ðŸ“– Fetching thread details:', threadId);
      const response = await axios.get(`/api/v1/forum/threads/${threadId}`, {
        timeout: 30000
      });
      console.log('âœ… Thread loaded successfully with', response.data?.data?.posts?.length, 'posts');

      if (response.data?.data) {
        setSelectedThread(response.data.data.thread);
        setThreadPosts(sortByNewest(response.data.data.posts || []));
      }
    } catch (error) {
      console.error('âŒ Error fetching thread:', error.message);

      // Retry logic
      if ((error.code === 'ECONNABORTED' || error.message.includes('timeout')) && retryCount < 1) {
        console.warn('âš ï¸ Timeout - Retrying... (Attempt ' + (retryCount + 2) + '/2)');
        setTimeout(() => {
          fetchThreadDetail(threadId, retryCount + 1);
        }, 1000);
        return;
      }

      if (user) {
        if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
          Alert.alert('Connection Timeout', 'Failed to load thread details. Please try again.');
        } else {
          Alert.alert('Error', 'Failed to load thread details');
        }
      }
    } finally {
      setLoadingPosts(false);
    }
  };


  const handleCreateThread = async () => {
    try {
      // Validate title
      if (!newThreadTitle.trim()) {
        Alert.alert('Validation', 'Please enter a thread title');
        return;
      }

      // Validate description
      const validation = validateContent(newThreadDesc);
      if (!validation.isValid) {
        Alert.alert('Validation Error', validation.message);
        return;
      }

      setPostingThread(true);
      let response;
      if (newThreadImages.length > 0) {
        console.log('ðŸ“¸ Creating thread WITH images:', newThreadImages.length);
        const form = new FormData();
        form.append('title', newThreadTitle);
        form.append('description', newThreadDesc);
        form.append('category', 'General');
        form.append('status', 'published');
        newThreadImages.forEach((img, idx) => {
          console.log(`ðŸ“¸ Adding image ${idx + 1}:`, img.name);
          form.append('images', {
            uri: img.uri,
            name: img.name || `image_${Date.now()}.jpg`,
            type: img.type || 'image/jpeg',
          });
        });
        console.log('ðŸš€ POST /api/v1/forum/threads (with FormData)');
        response = await axios.post('/api/v1/forum/threads', form, {
          timeout: 20000,
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        });
      } else {
        console.log('ðŸ“ Creating thread WITHOUT images');
        console.log('ðŸš€ POST /api/v1/forum/threads (JSON)');
        response = await axios.post(
          '/api/v1/forum/threads',
          {
            title: newThreadTitle,
            description: newThreadDesc,
            category: 'General',
            status: 'published'
          },
          { timeout: 15000 }
        );
      }

      console.log('âœ… Thread created successfully:', response.data?.data?._id);
      Alert.alert('Success', 'ðŸŽ‰ Thread posted successfully!');
      setCreateModalVisible(false);
      setNewThreadTitle('');
      setNewThreadDesc('');
      setNewThreadImages([]);
      fetchFeed({ showLoader: false });
    } catch (error) {
      console.error('âŒ Error creating thread:', error.message);
      console.error('âŒ Error code:', error.code);
      console.error('âŒ Error response:', error.response?.status, error.response?.data);
      console.error('âŒ Error config URL:', error.config?.url);
      console.error('âŒ Error config method:', error.config?.method);
      if (user) {
        const message = error.response?.data?.message || error.message || 'Failed to create thread';
        Alert.alert('Error', message);
      }
    } finally {
      setPostingThread(false);
    }
  };

  const pickThreadImagesFromGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow photo library access.');
        return;
      }
      let result;
      try {
        result = await ImagePicker.launchImageLibraryAsync({
          allowsMultipleSelection: true,
          quality: 0.8,
          selectionLimit: 10
        });
      } catch (err) {
        console.error('launchImageLibraryAsync (multi) error:', err);
        try {
          result = await ImagePicker.launchImageLibraryAsync({
            allowsMultipleSelection: true,
            quality: 0.8
          });
        } catch (err2) {
          console.error('launchImageLibraryAsync (fallback single) error:', err2);
          result = await ImagePicker.launchImageLibraryAsync({
            quality: 0.8
          });
        }
      }
      if (!result.canceled) {
        const assets = result.assets || [];
        const mapped = assets.map((a) => ({
          uri: a.uri,
          name: a.fileName || `image_${Date.now()}.jpg`,
          type: a.mimeType || a.type || 'image/jpeg'
        }));
        setNewThreadImages((prev) => {
          const combined = [...prev, ...mapped];
          return combined.slice(0, 10);
        });
      }
    } catch (e) {
      console.error('pickThreadImagesFromGallery error:', e);
      Alert.alert('Error', e?.message || 'Failed to pick images');
    }
  };

  const pickThreadImageFromCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow camera access.');
        return;
      }
      let result;
      try {
        result = await ImagePicker.launchCameraAsync({
          quality: 0.8,
        });
      } catch (err) {
        console.error('launchCameraAsync error:', err);
        result = await ImagePicker.launchCameraAsync({
          quality: 0.8,
        });
      }
      if (!result.canceled) {
        const asset = (result.assets && result.assets[0]) || null;
        if (asset) {
          const mapped = {
            uri: asset.uri,
            name: asset.fileName || `image_${Date.now()}.jpg`,
            type: asset.mimeType || asset.type || 'image/jpeg'
          };
          setNewThreadImages((prev) => {
            const combined = [...prev, mapped];
          return combined.slice(0, 10);
          });
        }
      }
    } catch (e) {
      console.error('pickThreadImageFromCamera error:', e);
      Alert.alert('Error', e?.message || 'Failed to capture image');
    }
  };

  const removeThreadImageAt = (idx) => {
    setNewThreadImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateReply = async () => {
    try {
      const validation = validateContent(newPostContent);
      if (!validation.isValid) {
        Alert.alert('Validation Error', validation.message);
        return;
      }

      setPostingReply(true);
      let response;
      if (replyImages.length > 0) {
        const form = new FormData();
        form.append('content', newPostContent);
        form.append('status', 'published');
        replyImages.forEach((img) => {
          form.append('images', {
            uri: img.uri,
            name: img.name || `image_${Date.now()}.jpg`,
            type: img.type || 'image/jpeg',
          });
        });
        response = await axios.post(
          `/api/v1/forum/threads/${selectedThread._id}/posts`,
          form,
          { timeout: 20000 }
        );
      } else {
        response = await axios.post(
          `/api/v1/forum/threads/${selectedThread._id}/posts`,
          { content: newPostContent, status: 'published' },
          { timeout: 15000 }
        );
      }

      Alert.alert('Success', 'âœ… Reply posted!');
      setNewPostContent('');
      setReplyImages([]);
      fetchThreadDetail(selectedThread._id);
    } catch (error) {
      console.error('Error creating reply:', error);
      if (user) {
        Alert.alert('Error', 'Failed to post reply');
      }
    } finally {
      setPostingReply(false);
    }
  };

  const pickReplyImagesFromGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow photo library access.');
        return;
      }
      let result;
      try {
        result = await ImagePicker.launchImageLibraryAsync({
          allowsMultipleSelection: true,
          quality: 0.8,
          selectionLimit: 10
        });
      } catch (err) {
        console.error('launchImageLibraryAsync (reply multi) error:', err);
        try {
          result = await ImagePicker.launchImageLibraryAsync({
            allowsMultipleSelection: true,
            quality: 0.8
          });
        } catch (err2) {
          console.error('launchImageLibraryAsync (reply fallback single) error:', err2);
          result = await ImagePicker.launchImageLibraryAsync({
            quality: 0.8
          });
        }
      }
      if (!result.canceled) {
        const assets = result.assets || [];
        const mapped = assets.map((a) => ({
          uri: a.uri,
          name: a.fileName || `image_${Date.now()}.jpg`,
          type: a.mimeType || a.type || 'image/jpeg'
        }));
        setReplyImages((prev) => {
          const combined = [...prev, ...mapped];
          return combined.slice(0, 10);
        });
      }
    } catch (e) {
      console.error('pickReplyImagesFromGallery error:', e);
      Alert.alert('Error', e?.message || 'Failed to pick images');
    }
  };

  const pickReplyImageFromCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow camera access.');
        return;
      }
      let result;
      try {
        result = await ImagePicker.launchCameraAsync({
          quality: 0.8,
        });
      } catch (err) {
        console.error('launchCameraAsync (reply) error:', err);
        result = await ImagePicker.launchCameraAsync({
          quality: 0.8,
        });
      }
      if (!result.canceled) {
        const asset = (result.assets && result.assets[0]) || null;
        if (asset) {
          const mapped = {
            uri: asset.uri,
            name: asset.fileName || `image_${Date.now()}.jpg`,
            type: asset.mimeType || asset.type || 'image/jpeg'
          };
          setReplyImages((prev) => {
            const combined = [...prev, mapped];
            return combined.slice(0, 10);
          });
        }
      }
    } catch (e) {
      console.error('pickReplyImageFromCamera error:', e);
      Alert.alert('Error', e?.message || 'Failed to capture image');
    }
  };

  const removeReplyImageAt = (idx) => {
    setReplyImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const renderImageGrid = (images, customWidth) => {
    const arr = Array.isArray(images) ? images : [];
    const urls = arr.map((img) => (img.url ? img.url : img.uri ? img.uri : img));
    if (urls.length === 0) return null;

    // Use customWidth if provided, otherwise default to feed card width
    // Feed card: width - 24 (screen padding) - 32 (card padding) = width - 56
    const availableWidth = customWidth || (width - 56);

    // Facebook styles adaptation:
    // We'll use a standard gap of 2.
    const gap = 4;

    if (urls.length === 1) {
      // Style 1: 1 image (Ratio 1:1 or original, let's keep it simple rectangular)
      return (
        <AppView style={styles.imageGridRow}>
          <Image source={{ uri: urls[0] }} style={{ width: availableWidth, height: availableWidth, borderRadius: 8 }} resizeMode="cover" />
        </AppView>
      );
    }

    if (urls.length === 2) {
      // Style 2: 2 images (Side by side, Ratio 1:1 each roughly)
      const itemWidth = (availableWidth - gap) / 2;
      return (
        <AppView style={[styles.imageGridRow, { flexDirection: 'row', gap }]}>
          <Image source={{ uri: urls[0] }} style={{ width: itemWidth, height: itemWidth, borderRadius: 8 }} resizeMode="cover" />
          <Image source={{ uri: urls[1] }} style={{ width: itemWidth, height: itemWidth, borderRadius: 8 }} resizeMode="cover" />
        </AppView>
      );
    }

    if (urls.length === 3) {
      // Style 6: 3 images (Left big vertical, Right two stacked)
      // Left width approx 2/3 or 1/2? Facebook Style 6 is usually 1 big left, 2 small right.
      // Let's do 50% split for simplicity or 60/40.
      // Common FB style: Left is vertical rectangle, Right is two squares.
      const colWidth = (availableWidth - gap) / 2;
      return (
        <AppView style={[styles.imageGridRow, { flexDirection: 'row', gap, height: availableWidth }]}>
          <Image source={{ uri: urls[0] }} style={{ width: colWidth, height: '100%', borderRadius: 8 }} resizeMode="cover" />
          <AppView style={{ width: colWidth, gap, height: '100%' }}>
            <Image source={{ uri: urls[1] }} style={{ width: '100%', flex: 1, borderRadius: 8 }} resizeMode="cover" />
            <Image source={{ uri: urls[2] }} style={{ width: '100%', flex: 1, borderRadius: 8 }} resizeMode="cover" />
          </AppView>
        </AppView>
      );
    }

    if (urls.length === 4) {
      // Style 8: 4 images (2x2 Grid)
      const itemWidth = (availableWidth - gap) / 2;
      return (
        <AppView style={[styles.imageGridRow, { gap }]}>
          <AppView style={{ flexDirection: 'row', gap }}>
            <Image source={{ uri: urls[0] }} style={{ width: itemWidth, height: itemWidth, borderRadius: 8 }} resizeMode="cover" />
            <Image source={{ uri: urls[1] }} style={{ width: itemWidth, height: itemWidth, borderRadius: 8 }} resizeMode="cover" />
          </AppView>
          <AppView style={{ flexDirection: 'row', gap }}>
            <Image source={{ uri: urls[2] }} style={{ width: itemWidth, height: itemWidth, borderRadius: 8 }} resizeMode="cover" />
            <Image source={{ uri: urls[3] }} style={{ width: itemWidth, height: itemWidth, borderRadius: 8 }} resizeMode="cover" />
          </AppView>
        </AppView>
      );
    }

    // 5 or more images
    // Style: Top half split in 2, Bottom half split in 3? Or 2x2 with last one having overlay.
    // Facebook Style for 5+: Usually 2 top (side by side), 3 bottom (side by side).
    // Or 1 big top, 3 small bottom.
    // Let's go with 2 top (squares), 3 bottom (squares).
    // Wait, the user prompt showed "Style 10 | 4 images" which is 1 top, 3 bottom.
    // Let's stick to a robust 2 top, 3 bottom layout for 5+ images to handle "and so on".

    // Actually, common "5+" layout:
    // Row 1: 2 images (50% w each)
    // Row 2: 3 images (33% w each) - last one has overlay.

    const count = urls.length;
    const topRowH = availableWidth * 0.6;
    const botRowH = availableWidth * 0.4; // slightly shorter row

    const topItemW = (availableWidth - gap) / 2;
    const botItemW = (availableWidth - gap * 2) / 3;

    return (
      <AppView style={[styles.imageGridRow, { gap }]}>
        <AppView style={{ flexDirection: 'row', gap, height: topRowH }}>
          <Image source={{ uri: urls[0] }} style={{ width: topItemW, height: '100%', borderRadius: 8 }} resizeMode="cover" />
          <Image source={{ uri: urls[1] }} style={{ width: topItemW, height: '100%', borderRadius: 8 }} resizeMode="cover" />
        </AppView>
        <AppView style={{ flexDirection: 'row', gap, height: botItemW }}>
          <Image source={{ uri: urls[2] }} style={{ width: botItemW, height: '100%', borderRadius: 8 }} resizeMode="cover" />
          <Image source={{ uri: urls[3] }} style={{ width: botItemW, height: '100%', borderRadius: 8 }} resizeMode="cover" />
          <AppView style={{ width: botItemW, height: '100%' }}>
            <Image source={{ uri: urls[4] }} style={{ width: '100%', height: '100%', borderRadius: 8 }} resizeMode="cover" />
            {count > 5 && (
              <AppView style={[styles.imageOverlay, { borderRadius: 8 }]}>
                <AppText style={styles.imageOverlayText}>+{count - 5}</AppText>
              </AppView>
            )}
          </AppView>
        </AppView>
      </AppView>
    );
  };

  const isSameUserId = (value, userIdStr) => {
    if (!value || !userIdStr) return false;
    return String(value) === userIdStr;
  };

  const detectUserLikedFromData = (thread) => {
    if (!thread || !user) return false;
    if (typeof thread.isLiked === 'boolean') return thread.isLiked;
    if (typeof thread.hasLiked === 'boolean') return thread.hasLiked;
    if (typeof thread.userHasLiked === 'boolean') return thread.userHasLiked;
    if (typeof thread.likedByCurrentUser === 'boolean') return thread.likedByCurrentUser;
    if (typeof thread.currentUserLiked === 'boolean') return thread.currentUserLiked;
    if (thread.currentUserReaction && String(thread.currentUserReaction).toLowerCase() === 'liked') return true;
    if (thread.likeStatus && String(thread.likeStatus).toLowerCase() === 'liked') return true;

    const uid = user._id || user.id;
    const userIdStr = uid ? String(uid) : '';
    if (!userIdStr || !Array.isArray(thread.likes)) return false;

    return thread.likes.some((like) => {
      if (!like) return false;
      if (typeof like !== 'object') return String(like) === userIdStr;
      if (like && typeof like === 'object') {
        return (
          isSameUserId(like._id, userIdStr) ||
          isSameUserId(like.id, userIdStr) ||
          isSameUserId(like.user, userIdStr) ||
          isSameUserId(like.userId, userIdStr) ||
          isSameUserId(like?.user?._id, userIdStr) ||
          isSameUserId(like?.user?.id, userIdStr)
        );
      }
      return false;
    });
  };

  const hasUserLiked = (thread) => {
    if (!thread || !user) return false;
    if (thread._id && typeof likedThreadOverrides[thread._id] === 'boolean') {
      return likedThreadOverrides[thread._id];
    }
    return detectUserLikedFromData(thread);
  };

  const handleLikeThread = async (threadOrId) => {
    const threadId = typeof threadOrId === 'string' ? threadOrId : threadOrId?._id;
    if (!threadId) return;

    const sourceThread =
      typeof threadOrId === 'object' && threadOrId
        ? threadOrId
        : (feed.find((t) => t._id === threadId) || (selectedThread?._id === threadId ? selectedThread : null));
    const fallbackNextLiked = !hasUserLiked(sourceThread || { _id: threadId });

    try {
      const response = await axios.post(
        `/api/v1/forum/threads/${threadId}/like`,
        {},
        { timeout: 15000 }
      );

      const serverIsLiked = response?.data?.data?.isLiked;
      const serverLikesCount = Number(response?.data?.data?.likesCount);
      const resolvedIsLiked = typeof serverIsLiked === 'boolean' ? serverIsLiked : fallbackNextLiked;

      setLikedThreadOverrides((prev) => ({ ...prev, [threadId]: resolvedIsLiked }));
      if (Number.isFinite(serverLikesCount)) {
        setFeed((prev) =>
          prev.map((thread) =>
            thread._id === threadId ? { ...thread, likesCount: serverLikesCount } : thread
          )
        );
        setSelectedThread((prev) => {
          if (!prev || prev._id !== threadId) return prev;
          return { ...prev, likesCount: serverLikesCount };
        });
      }

      // Keep scroll position stable: avoid full list reload after like toggle
    } catch (error) {
      console.error('Error liking thread:', error);
    }
  };

  const detectUserLikedPostFromData = (post) => {
    if (!post || !user) return false;
    if (typeof post.isLiked === 'boolean') return post.isLiked;
    if (typeof post.hasLiked === 'boolean') return post.hasLiked;
    if (typeof post.userHasLiked === 'boolean') return post.userHasLiked;
    if (typeof post.likedByCurrentUser === 'boolean') return post.likedByCurrentUser;
    if (typeof post.currentUserLiked === 'boolean') return post.currentUserLiked;
    if (post.currentUserReaction && String(post.currentUserReaction).toLowerCase() === 'liked') return true;
    if (post.likeStatus && String(post.likeStatus).toLowerCase() === 'liked') return true;

    const uid = user._id || user.id;
    const userIdStr = uid ? String(uid) : '';
    if (!userIdStr || !Array.isArray(post.likes)) return false;

    return post.likes.some((like) => {
      if (!like) return false;
      if (typeof like !== 'object') return String(like) === userIdStr;
      if (like && typeof like === 'object') {
        return (
          isSameUserId(like._id, userIdStr) ||
          isSameUserId(like.id, userIdStr) ||
          isSameUserId(like.user, userIdStr) ||
          isSameUserId(like.userId, userIdStr) ||
          isSameUserId(like?.user?._id, userIdStr) ||
          isSameUserId(like?.user?.id, userIdStr)
        );
      }
      return false;
    });
  };

  const hasUserLikedPost = (post) => {
    if (!post || !user) return false;
    if (post._id && typeof likedPostOverrides[post._id] === 'boolean') {
      return likedPostOverrides[post._id];
    }
    return detectUserLikedPostFromData(post);
  };

  const handleLikePost = async (postOrId) => {
    const postId = typeof postOrId === 'string' ? postOrId : postOrId?._id;
    if (!postId) return;

    const sourcePost =
      typeof postOrId === 'object' && postOrId
        ? postOrId
        : threadPosts.find((p) => p._id === postId);

    const fallbackNextLiked = !hasUserLikedPost(sourcePost || { _id: postId });

    try {
      const response = await axios.post(
        `/api/v1/forum/posts/${postId}/like`,
        {},
        { timeout: 15000 }
      );

      const serverIsLiked = response?.data?.data?.isLiked;
      const serverLikesCount = Number(response?.data?.data?.likesCount);
      const resolvedIsLiked = typeof serverIsLiked === 'boolean' ? serverIsLiked : fallbackNextLiked;

      setLikedPostOverrides((prev) => ({ ...prev, [postId]: resolvedIsLiked }));
      if (Number.isFinite(serverLikesCount)) {
        setThreadPosts((prev) =>
          prev.map((post) =>
            post._id === postId ? { ...post, likesCount: serverLikesCount } : post
          )
        );
      }

      // Keep reply list position stable: avoid full reload after like toggle
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const hasThreadImages = (thread) => {
    if (!thread) return false;
    if (Array.isArray(thread.images) && thread.images.length > 0) return true;
    return Boolean(thread?.thumbnail?.url || thread?.imageUrl);
  };

  // Clear interaction (Remove Interest / Restore Interest)
  const handleClearInteraction = async (threadId) => {
    try {
      await axios.delete(
        `/api/v1/forum/threads/${threadId}/interaction`,
        { timeout: 15000 }
      );
      console.log('âœ… Interaction cleared for thread', threadId);

      // If in 'interested' tab (Remove Interest), remove from list
      if (activeTab === 'interested') {
        setInterestedThreads(prev => prev.filter(t => t._id !== threadId));
      }
      // If in 'uninterested' tab (Restore Interest), remove from list
      else if (activeTab === 'uninterested') {
        setUninterestedThreads(prev => prev.filter(t => t._id !== threadId));
      }

      Alert.alert('Success', 'âœ… Post status reset');
    } catch (error) {
      console.error('âŒ Error clearing interaction:', error.message);
      Alert.alert('Error', 'Failed to update post status');
    }
  };

  const handleMarkInterested = async (threadId) => {
    try {
      await axios.post(
        `/api/v1/forum/threads/${threadId}/interested`,
        {},
        { timeout: 15000 }
      );
      console.log('âœ… Thread marked as interested');

      // If in feed, DO NOT remove it (it stays, just marked interested)

      Alert.alert('Success', 'âœ… Post marked as interesting!');
    } catch (error) {
      console.error('âŒ Error marking interested:', error.message);
      Alert.alert('Error', 'Failed to mark as interested');
    }
  };

  const handleMarkUninterested = async (threadId) => {
    try {
      await axios.post(
        `/api/v1/forum/threads/${threadId}/uninterested`,
        {},
        { timeout: 15000 }
      );
      console.log('âœ… Thread marked as uninterested');

      // If in feed, REMOVE it
      if (activeTab === 'feed') {
        setFeed(prev => prev.filter(t => t._id !== threadId));
      }

      Alert.alert('Success', 'âž– Post marked as not interesting');
    } catch (error) {
      console.error('âŒ Error marking uninterested:', error.message);
      Alert.alert('Error', 'Failed to mark as uninterested');
    }
  };

  const handleSavePost = async (threadId) => {
    try {
      await axios.post(
        `/api/v1/forum/threads/${threadId}/save`,
        {},
        { timeout: 15000 }
      );
      console.log('âœ… Thread saved');

      // If in saved tab (Unsave), remove it
      if (activeTab === 'saved') {
        setSavedThreads(prev => prev.filter(t => t._id !== threadId));
      }
      // If in feed, keep it there

      Alert.alert('Success', 'ðŸ”– Post saved/unsaved!');
    } catch (error) {
      console.error('âŒ Error saving post:', error.message);
      Alert.alert('Error', 'Failed to save post');
    }
  };

  const handleSubmitReport = async () => {
    try {
      if (!reportReason.trim()) {
        Alert.alert('Required', 'Please provide a reason for the report');
        return;
      }

      setSubmittingReport(true);

      await axios.post(
        `/api/v1/forum/threads/${selectedThreadForAction._id}/report`,
        { reason: reportReason },
        { timeout: 15000 }
      );

      console.log('âœ… Report submitted');
      Alert.alert('Success', 'ðŸš© Report submitted successfully!');
      setReportModalVisible(false);
      setReportReason('');
      setSelectedThreadForAction(null);
    } catch (error) {
      console.error('âŒ Error submitting report:', error.message);
      const errorMsg = error.response?.data?.message || 'Failed to submit report';
      Alert.alert('Error', errorMsg);
    } finally {
      setSubmittingReport(false);
    }
  };

  // ============ FETCH INTERESTED THREADS ============
  const fetchInterestedThreads = async () => {
    try {
      setTabLoading(prev => ({ ...prev, interested: true }));
      console.log('ðŸ“Œ Fetching interested threads...');

      const response = await axios.get('/api/v1/forum/threads/interested/all', {
        timeout: 10000
      });

      console.log('âœ… Interested threads loaded:', response.data?.data?.length || 0, 'items');
      setInterestedThreads(sortByNewest(response.data?.data || []));
    } catch (error) {
      console.error('âŒ Error fetching interested threads:', error.message);
      if (user) {
        Alert.alert('Error', 'Failed to load interested posts');
      }
    } finally {
      setTabLoading(prev => ({ ...prev, interested: false }));
    }
  };

  // ============ FETCH UNINTERESTED THREADS ============
  const fetchUninterestedThreads = async () => {
    try {
      setTabLoading(prev => ({ ...prev, uninterested: true }));
      console.log('âŒ Fetching uninterested threads...');

      const response = await axios.get('/api/v1/forum/threads/uninterested/all', {
        timeout: 10000
      });

      console.log('âœ… Uninterested threads loaded:', response.data?.data?.length || 0, 'items');
      setUninterestedThreads(sortByNewest(response.data?.data || []));
    } catch (error) {
      console.error('âŒ Error fetching uninterested threads:', error.message);
      if (user) {
        Alert.alert('Error', 'Failed to load uninterested posts');
      }
    } finally {
      setTabLoading(prev => ({ ...prev, uninterested: false }));
    }
  };

  // ============ FETCH SAVED THREADS ============
  const fetchSavedThreads = async () => {
    try {
      setTabLoading(prev => ({ ...prev, saved: true }));
      console.log('ðŸ”– Fetching saved threads...');

      const response = await axios.get('/api/v1/forum/saved-threads', {
        timeout: 10000
      });

      console.log('âœ… Saved threads loaded:', response.data?.data?.length || 0, 'items');
      setSavedThreads(sortByNewest(response.data?.data || []));
    } catch (error) {
      console.error('âŒ Error fetching saved threads:', error.message);
      if (user) {
        Alert.alert('Error', 'Failed to load saved posts');
      }
    } finally {
      setTabLoading(prev => ({ ...prev, saved: false }));
    }
  };

  // ============ FETCH ALL USERS ============
  const fetchAllUsers = async (search = '') => {
    try {
      setTabLoading(prev => ({ ...prev, users: true }));
      console.log('ðŸ‘¥ Fetching all users with search:', search);

      const response = await axios.get('/api/v1/users/all-users', {
        params: { search },
        timeout: 10000
      });

      console.log('âœ… Users loaded:', response.data?.data?.length || 0, 'users');
      setAllUsers(response.data?.data || []);
    } catch (error) {
      console.error('âŒ Error fetching users:', error.message);
      if (user) {
        Alert.alert('Error', 'Failed to load users');
      }
    } finally {
      setTabLoading(prev => ({ ...prev, users: false }));
    }
  };

  // ============ SEND FRIEND REQUEST ============
  const handleSendFriendRequest = async (userId, userName) => {
    try {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: true }));

      await axios.post(
        `/api/v1/users/friend-request/${userId}`,
        {},
        { timeout: 15000 }
      );

      Alert.alert('Success', `Friend request sent to ${userName}`);

      // Update user status in list
      setAllUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, friendStatus: 'pending_sent' } : u
      ));
    } catch (error) {
      console.error('âŒ Error sending friend request:', error.message);
      Alert.alert('Error', error.response?.data?.message || 'Failed to send friend request');
    } finally {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: false }));
    }
  };

  // ============ CANCEL FRIEND REQUEST ============
  const handleCancelFriendRequest = async (userId) => {
    try {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: true }));

      await axios.put(
        `/api/v1/users/friend-request/cancel/${userId}`,
        {},
        { timeout: 15000 }
      );

      // Update user status in list
      setAllUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, friendStatus: 'none' } : u
      ));
    } catch (error) {
      console.error('âŒ Error canceling request:', error.message);
      Alert.alert('Error', 'Failed to cancel request');
    } finally {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: false }));
    }
  };

  // ============ ACCEPT FRIEND REQUEST ============
  const handleAcceptFriendRequest = async (userId, userName) => {
    try {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: true }));

      await axios.put(
        `/api/v1/users/friend-request/accept/${userId}`,
        {},
        { timeout: 15000 }
      );

      Alert.alert('Success', `You are now friends with ${userName}`);

      // Update user status in list
      setAllUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, friendStatus: 'friends' } : u
      ));
    } catch (error) {
      console.error('âŒ Error accepting request:', error.message);
      Alert.alert('Error', 'Failed to accept request');
    } finally {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: false }));
    }
  };

  // ============ DECLINE FRIEND REQUEST ============
  const handleDeclineFriendRequest = async (userId) => {
    try {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: true }));

      await axios.put(
        `/api/v1/users/friend-request/decline/${userId}`,
        {},
        { timeout: 15000 }
      );

      // Update user status in list
      setAllUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, friendStatus: 'none' } : u
      ));
    } catch (error) {
      console.error('âŒ Error declining request:', error.message);
      Alert.alert('Error', 'Failed to decline request');
    } finally {
      setSendingFriendRequest(prev => ({ ...prev, [userId]: false }));
    }
  };

  // ============ REMOVE FRIEND (UNFRIEND) ============
  const handleRemoveFriend = async (userId, userName) => {
    Alert.alert(
      'Unfriend',
      `Are you sure you want to remove ${userName} as a friend?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unfriend',
          style: 'destructive',
          onPress: async () => {
            try {
              setSendingFriendRequest(prev => ({ ...prev, [userId]: true }));

              await axios.delete(
                `/api/v1/users/friend/${userId}`,
                { timeout: 15000 }
              );

              setAllUsers(prev => prev.map(u =>
                u._id === userId ? { ...u, friendStatus: 'none' } : u
              ));
            } catch (error) {
              console.error('âŒ Error removing friend:', error.message);
              Alert.alert('Error', 'Failed to unfriend');
            } finally {
              setSendingFriendRequest(prev => ({ ...prev, [userId]: false }));
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <AppSafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <AppView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText style={[styles.loadingText, { color: colors.text, marginTop: 16 }]}>
            Loading forums...
          </AppText>
        </AppView>
      </AppSafeAreaView>
    );
  }

  const getRelativeTime = (dateString) => {
    const now = new Date();
    const past = new Date(dateString);
    const diffInSeconds = Math.floor((now - past) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
    if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 604800)}w ago`;
    if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)}mo ago`;
    return `${Math.floor(diffInSeconds / 31536000)}y ago`;
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasSearch = normalizedQuery.length > 0;

  const threadMatchesQuery = (item) => {
    if (!hasSearch) return true;
    const title = (item?.title || item?.threadTitle || '').toLowerCase();
    const author = (
      item?.createdBy?.name ||
      item?.author?.name ||
      item?.user?.name ||
      item?.createdBy?.email ||
      ''
    ).toLowerCase();
    return title.includes(normalizedQuery) || author.includes(normalizedQuery);
  };

  const userMatchesQuery = (item) => {
    if (!hasSearch) return true;
    const name = (item?.name || '').toLowerCase();
    return name.includes(normalizedQuery);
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
        onLogout={() => {
          // âš¡ Fast logout - immediate response (backend call happens in background)
          logout(navigation);
        }}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          styles.scrollContentWithActionFab,
          { backgroundColor: '#F8F9FA' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <AppView style={[styles.headerCard, { backgroundColor: colors.primary }]}>
          <MaterialCommunityIcons name="forum" size={32} color="#FFFFFF" />
          <AppView style={styles.headerContent}>
            <AppText style={styles.headerTitle}>Community Forum</AppText>
            <AppText style={styles.headerSubtitle}>Share farming knowledge and tips</AppText>
          </AppView>
        </AppView>

        <AppView style={[styles.forumViewSwitch, { backgroundColor: '#EAF4EF' }]}>
          {[
            { key: 'basics', label: 'Basics' },
            { key: 'more', label: 'More options' },
          ].map((option) => (
            <AppTouchableOpacity
              key={option.key}
              style={[
                styles.forumViewButton,
                {
                  backgroundColor: forumView === option.key ? colors.primary : 'transparent',
                  borderColor: forumView === option.key ? colors.primary : 'transparent',
                },
              ]}
              onPress={() => handleForumViewChange(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: forumView === option.key }}
            >
              <AppText
                style={[
                  styles.forumViewButtonText,
                  { color: forumView === option.key ? '#FFFFFF' : colors.text },
                ]}
              >
                {option.label}
              </AppText>
            </AppTouchableOpacity>
          ))}
        </AppView>

        {forumView === 'basics' ? (
          <AppView style={[styles.basicIntroCard, { borderColor: colors.border }]}>
            <AppView style={styles.basicIntroCopy}>
              <AppText style={[styles.basicIntroTitle, { color: colors.text }]}>
                Ask a question or share a tip
              </AppText>
              <AppText style={[styles.basicIntroText, { color: colors.textLight }]}>
                Tell other pepper farmers what you need help with. You can add a photo.
              </AppText>
            </AppView>
            <MaterialCommunityIcons name="account-group-outline" size={28} color={colors.primary} />
          </AppView>
        ) : (
          <>
            <AppView style={styles.searchContainer}>
              <AppView style={[styles.searchBar, { borderColor: colors.border }]}>
                <Feather name="search" size={18} color={colors.textLight} />
                <AppTextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder={activeTab === 'users' ? 'Search users by name' : 'Search'}
                  placeholderTextColor={colors.textLight}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  returnKeyType="search"
                  autoCorrect={false}
                />
                {hasSearch && (
                  <AppTouchableOpacity
                    onPress={() => setSearchQuery('')}
                    style={styles.searchClear}
                  >
                    <Feather name="x" size={16} color={colors.textLight} />
                  </AppTouchableOpacity>
                )}
              </AppView>
            </AppView>

            <AppView style={styles.categoriesContainer}>
              <AppView style={{ flexDirection: 'row', paddingHorizontal: 12, gap: 8 }}>
                <AppTouchableOpacity
                  style={[
                    styles.categoryTab,
                    {
                      backgroundColor: filterType === 'all' ? colors.primary : '#FFFFFF',
                      borderColor: filterType === 'all' ? colors.primary : colors.border,
                    }
                  ]}
                  onPress={() => {
                    setActiveTab('feed');
                    setFilterType('all');
                  }}
                >
                  <AppText style={[
                    styles.categoryTabText,
                    { color: filterType === 'all' ? '#FFFFFF' : colors.text }
                  ]}>
                    All
                  </AppText>
                </AppTouchableOpacity>
                <AppTouchableOpacity
                  style={[
                    styles.categoryTab,
                    {
                      backgroundColor: filterType === 'friends' ? colors.primary : '#FFFFFF',
                      borderColor: filterType === 'friends' ? colors.primary : colors.border,
                    }
                  ]}
                  onPress={() => {
                    setActiveTab('feed');
                    setFilterType('friends');
                  }}
                >
                  <AppText style={[
                    styles.categoryTabText,
                    { color: filterType === 'friends' ? '#FFFFFF' : colors.text }
                  ]}>
                    Friends
                  </AppText>
                </AppTouchableOpacity>
                <AppTouchableOpacity
                  style={[
                    styles.categoryTab,
                    {
                      backgroundColor: filterType === 'myPosts' ? colors.primary : '#FFFFFF',
                      borderColor: filterType === 'myPosts' ? colors.primary : colors.border,
                      marginRight: 0,
                    }
                  ]}
                  onPress={() => {
                    setActiveTab('feed');
                    setFilterType('myPosts');
                  }}
                >
                  <AppText style={[
                    styles.categoryTabText,
                    { color: filterType === 'myPosts' ? '#FFFFFF' : colors.text }
                  ]}>
                    My Posts
                  </AppText>
                </AppTouchableOpacity>
              </AppView>
            </AppView>
          </>
        )}

        {/* Filter handled via right drawer (All, Friends) */}

        {/* Content: Feed of Threads and Posts */}
        {(() => {
          const isLoading = activeTab === 'feed' ? loading : tabLoading[activeTab];
          let displayData = [];

          if (activeTab === 'feed') {
            displayData = feed;
          } else if (activeTab === 'interested') {
            displayData = interestedThreads;
          } else if (activeTab === 'uninterested') {
            displayData = uninterestedThreads;
          } else if (activeTab === 'saved') {
            displayData = savedThreads;
          } else if (activeTab === 'users') {
            displayData = allUsers;
          }

          if (hasSearch) {
            displayData = activeTab === 'users'
              ? displayData.filter(userMatchesQuery)
              : displayData.filter(threadMatchesQuery);
          }

          return (
            <>
              {isLoading ? (
                <AppView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <AppText style={[styles.loadingText, { color: colors.text, marginTop: 16 }]}>
                    Loading...
                  </AppText>
                </AppView>
              ) : displayData.length === 0 ? (
                <AppView style={styles.emptyState}>
                  <MaterialCommunityIcons
                    name={'forum-outline'}
                    size={60}
                    color={colors.border}
                  />
                  <AppText style={[styles.emptyText, { color: colors.text }]}>
                    {hasSearch ? 'No matching results' : (forumView === 'basics' ? 'No questions yet' : 'No posts yet')}
                  </AppText>
                  <AppText style={[styles.emptySubtext, { color: colors.textLight }]}>
                    {hasSearch
                      ? 'Try a different name or title.'
                      : (forumView === 'basics'
                        ? 'Ask the first question or share a tip with other pepper farmers.'
                        : 'Be the first to start a discussion!')}
                  </AppText>
                </AppView>
              ) : (
                <FlatList
                  data={displayData}
                  renderItem={({ item, index }) => {
                    if (activeTab === 'users') {
                      return (
                        <AppView
                          style={[styles.userCard, { borderColor: colors.border, backgroundColor: '#FFFFFF' }]}
                        >
                          <Image
                            source={{ uri: item.avatar?.url || 'https://via.placeholder.com/60' }}
                            style={styles.userAvatar}
                          />
                          <AppView style={styles.userInfo}>
                            <AppText style={[styles.userName, { color: colors.text }]}>
                              {item.name}
                            </AppText>
                            <AppText style={[styles.userEmail, { color: colors.textLight }]}>
                              {item.email}
                            </AppText>
                            {/* Status Indicator */}
                            {item.friendStatus === 'friends' && (
                              <AppView style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                <MaterialCommunityIcons name="check-circle" size={12} color={colors.success} />
                                <AppText style={{ marginLeft: 4, fontSize: 11, color: colors.success, fontWeight: '600' }}>
                                  Connected
                                </AppText>
                              </AppView>
                            )}
                          </AppView>

                          {/* Action Buttons */}
                          {item.friendStatus === 'friends' ? (
                            <AppTouchableOpacity
                              style={[
                                styles.friendButton,
                                {
                                  backgroundColor: '#ECFDF5',
                                  borderWidth: 1,
                                  borderColor: colors.success,
                                  paddingHorizontal: 12
                                }
                              ]}
                              onPress={() => handleRemoveFriend(item._id, item.name)}
                              disabled={sendingFriendRequest[item._id]}
                            >
                              {sendingFriendRequest[item._id] ? (
                                <ActivityIndicator size="small" color={colors.success} />
                              ) : (
                                <AppText style={{ color: colors.success, fontWeight: '600', fontSize: 12 }}>Friends</AppText>
                              )}
                            </AppTouchableOpacity>
                          ) : item.friendStatus === 'pending_sent' ? (
                            <AppTouchableOpacity
                              style={[
                                styles.friendButton,
                                {
                                  backgroundColor: '#F3F4F6',
                                  borderWidth: 1,
                                  borderColor: '#D1D5DB',
                                  paddingHorizontal: 12
                                }
                              ]}
                              onPress={() => handleCancelFriendRequest(item._id)}
                              disabled={sendingFriendRequest[item._id]}
                            >
                              {sendingFriendRequest[item._id] ? (
                                <ActivityIndicator size="small" color="#6B7280" />
                              ) : (
                                <AppText style={{ color: '#6B7280', fontWeight: '600', fontSize: 12 }}>Cancel</AppText>
                              )}
                            </AppTouchableOpacity>
                          ) : item.friendStatus === 'pending_received' ? (
                            <AppView style={{ flexDirection: 'row', gap: 8 }}>
                              <AppTouchableOpacity
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 16,
                                  backgroundColor: colors.success,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  elevation: 2
                                }}
                                onPress={() => handleAcceptFriendRequest(item._id, item.name)}
                                disabled={sendingFriendRequest[item._id]}
                              >
                                {sendingFriendRequest[item._id] ? (
                                  <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                  <MaterialCommunityIcons name="check" size={16} color="#FFFFFF" />
                                )}
                              </AppTouchableOpacity>

                              <AppTouchableOpacity
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 16,
                                  backgroundColor: colors.danger,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  elevation: 2
                                }}
                                onPress={() => handleDeclineFriendRequest(item._id)}
                                disabled={sendingFriendRequest[item._id]}
                              >
                                <MaterialCommunityIcons name="close" size={16} color="#FFFFFF" />
                              </AppTouchableOpacity>
                            </AppView>
                          ) : (
                            <AppTouchableOpacity
                              style={[
                                styles.friendButton,
                                {
                                  backgroundColor: colors.primary,
                                  paddingHorizontal: 12
                                }
                              ]}
                              onPress={() => handleSendFriendRequest(item._id, item.name)}
                              disabled={sendingFriendRequest[item._id]}
                            >
                              {sendingFriendRequest[item._id] ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                              ) : (
                                <>
                                  <MaterialCommunityIcons name="plus-circle" size={16} color="#FFFFFF" />
                                  <AppText style={styles.friendButtonText}>Add</AppText>
                                </>
                              )}
                            </AppTouchableOpacity>
                          )}
                        </AppView>
                      );
                    }
                    // Render ThreadCard for other tabs
                    return (
                    <AppView key={item._id}>
                    <AppTouchableOpacity
                      style={[
                        styles.threadCard,
                        { borderColor: colors.border },
                        openMenuThreadId === item._id && styles.threadCardMenuOpen
                      ]}
                      onPress={() => {
                        setSelectedThread(item);
                        fetchThreadDetail(item._id);
                        setThreadDetailVisible(true);
                      }}
                    >
                      <AppView style={styles.threadHeader}>
                        <AppView style={{ flexDirection: 'row', flex: 1, alignItems: 'center', gap: 10 }}>
                          <Image
                            source={{ uri: item.createdBy?.avatar?.url || 'https://via.placeholder.com/40' }}
                            style={styles.threadAvatar}
                          />
                          <AppView>
                            <AppText style={[styles.threadAuthor, { color: colors.text }]}>
                              {item.createdBy?.name || 'User'}
                            </AppText>
                            <AppText style={[styles.threadTime, { color: colors.textLight }]}>
                              {getRelativeTime(item.createdAt)}
                            </AppText>
                          </AppView>
                        </AppView>
                        {forumView === 'more' && (
                          <AppView style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <AppTouchableOpacity
                              onPress={(e) => {
                                e.stopPropagation();
                                setOpenMenuThreadId(openMenuThreadId === item._id ? null : item._id);
                              }}
                              style={[
                                styles.menuButton,
                                !hasThreadImages(item) && styles.menuButtonCompact
                              ]}
                            >
                              <MaterialCommunityIcons
                                name="dots-horizontal"
                                size={hasThreadImages(item) ? 20 : 16}
                                color={colors.primary}
                              />
                            </AppTouchableOpacity>
                          </AppView>
                        )}
                      </AppView>

                      {/* Dropdown Menu Overlay - Rendered conditionally when open */}
                      {forumView === 'more' && openMenuThreadId === item._id && (
                        <AppView style={styles.menuDropdownWrap}>
                          <AppView style={[
                            styles.menuDropdown,
                            { backgroundColor: '#FFFFFF', borderColor: colors.border },
                            !hasThreadImages(item) && styles.menuDropdownNoImage
                          ]}>
                            <AppView style={styles.menuHeader}>
                              <AppText style={[styles.menuHeaderTitle, { color: colors.text }]}>Manage this post</AppText>
                            </AppView>
                            <ScrollView
                              style={!hasThreadImages(item) ? styles.menuOptionsScrollable : undefined}
                              contentContainerStyle={styles.menuOptionsContent}
                              showsVerticalScrollIndicator={!hasThreadImages(item)}
                              nestedScrollEnabled
                            >
                            {activeTab !== 'interested' && activeTab !== 'uninterested' && activeTab !== 'saved' && (
                              <>
                                <AppTouchableOpacity
                                  style={styles.menuOption}
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuThreadId(null);
                                    handleMarkInterested(item._id);
                                  }}
                                >
                                  <MaterialCommunityIcons name="heart" size={18} color={colors.success} />
                                  <AppText style={[styles.menuOptionText, { color: colors.text }]}>Interested</AppText>
                                </AppTouchableOpacity>
                                <AppTouchableOpacity
                                  style={styles.menuOption}
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuThreadId(null);
                                    handleMarkUninterested(item._id);
                                  }}
                                >
                                  <MaterialCommunityIcons name="minus-circle" size={18} color={colors.warning} />
                                  <AppText style={[styles.menuOptionText, { color: colors.text }]}>Not Interested</AppText>
                                </AppTouchableOpacity>
                                <AppTouchableOpacity
                                  style={styles.menuOption}
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuThreadId(null);
                                    handleSavePost(item._id);
                                  }}
                                >
                                  <MaterialCommunityIcons name="bookmark" size={18} color={colors.primary} />
                                  <AppText style={[styles.menuOptionText, { color: colors.text }]}>Save Post</AppText>
                                </AppTouchableOpacity>
                              </>
                            )}

                            {/* Undo Actions based on active tab */}
                            {activeTab === 'interested' && (
                              <AppTouchableOpacity
                                style={styles.menuOption}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuThreadId(null);
                                  handleClearInteraction(item._id); // Clear status (remove from interested)
                                }}
                              >
                                <MaterialCommunityIcons name="minus-circle" size={18} color={colors.warning} />
                                <AppText style={[styles.menuOptionText, { color: colors.text }]}>Remove Interest</AppText>
                              </AppTouchableOpacity>
                            )}

                            {activeTab === 'uninterested' && (
                              <AppTouchableOpacity
                                style={styles.menuOption}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuThreadId(null);
                                  handleClearInteraction(item._id); // Clear status (restore to feed)
                                }}
                              >
                                <MaterialCommunityIcons name="heart" size={18} color={colors.success} />
                                <AppText style={[styles.menuOptionText, { color: colors.text }]}>Restore Interest</AppText>
                              </AppTouchableOpacity>
                            )}

                            {activeTab === 'saved' && (
                              <AppTouchableOpacity
                                style={styles.menuOption}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuThreadId(null);
                                  handleSavePost(item._id); // Toggle save (unsave)
                                }}
                              >
                                <MaterialCommunityIcons name="bookmark-off" size={18} color={colors.textLight} />
                                <AppText style={[styles.menuOptionText, { color: colors.text }]}>Unsave Post</AppText>
                              </AppTouchableOpacity>
                            )}

                            <AppTouchableOpacity
                              style={[styles.menuOption, styles.menuOptionDanger]}
                              onPress={(e) => {
                                e.stopPropagation();
                                setSelectedThreadForAction(item);
                                setOpenMenuThreadId(null);
                                setReportModalVisible(true);
                              }}
                            >
                              <MaterialCommunityIcons name="flag" size={18} color={colors.danger} />
                              <AppText style={[styles.menuOptionText, { color: colors.danger }]}>Report</AppText>
                            </AppTouchableOpacity>
                            </ScrollView>
                          </AppView>
                        </AppView>
                      )}

                      <AppText style={[styles.threadTitle, { color: colors.text, marginBottom: 4 }]}>
                        {item.title}
                      </AppText>
                      <AppText style={[styles.threadDesc, { color: colors.text }]} numberOfLines={4}>
                        {item.description}
                      </AppText>

                      {renderImageGrid(
                        Array.isArray(item?.images) && item.images.length > 0
                          ? item.images
                          : (item?.thumbnail?.url || item?.imageUrl
                              ? [item?.thumbnail?.url || item?.imageUrl]
                              : [])
                      )}

                      <AppView style={styles.threadFooter}>
                        <AppTouchableOpacity
                          style={styles.footerAction}
                          onPress={() => handleLikeThread(item)}
                        >
                          <AppView style={[
                            styles.likeIconBadge,
                            hasUserLiked(item) ? styles.likeIconBadgeActive : styles.likeIconBadgeIdle,
                          ]}>
                            <MaterialCommunityIcons
                              name={hasUserLiked(item) ? "thumb-up" : "thumb-up-outline"}
                              size={14}
                              color={hasUserLiked(item) ? '#2563EB' : '#FFFFFF'}
                            />
                          </AppView>
                          <AppText style={[styles.footerActionText, hasUserLiked(item) && styles.footerActionTextActive]}>
                            {hasUserLiked(item) ? 'Liked' : 'Like'} ({item.likesCount || 0})
                          </AppText>
                        </AppTouchableOpacity>

                        <AppTouchableOpacity
                          style={styles.footerAction}
                          onPress={() => {
                            setSelectedThread(item);
                            fetchThreadDetail(item._id);
                            setThreadDetailVisible(true);
                          }}
                        >
                          <MaterialCommunityIcons name="comment-outline" size={18} color={colors.primary} />
                          <AppText style={styles.footerActionText}>Comment ({item.repliesCount || 0})</AppText>
                        </AppTouchableOpacity>

                      </AppView>
                    </AppTouchableOpacity>
                    </AppView>
                    );
                  }}
                  keyExtractor={(item) => item._id}
                  ListFooterComponent={null}
                  scrollEnabled={false}
                  nestedScrollEnabled={true}
                />
              )}
            </>
          );
        })()}

        <AppView style={{ height: 30 }} />
      </ScrollView>
      {/* Forum action button */}
      <AppView style={styles.fabContainer} pointerEvents="box-none">
        {forumView === 'basics' ? (
          <AppTouchableOpacity
            style={[styles.forumActionFab, { backgroundColor: colors.primary }]}
            onPress={() => handleFabAction('create')}
            accessibilityRole="button"
            accessibilityLabel="Ask a question"
          >
            <Feather name="edit-3" size={19} color="#FFFFFF" />
            <AppText style={styles.forumActionFabText}>Ask a question</AppText>
          </AppTouchableOpacity>
        ) : (
          <AppTouchableOpacity
            style={[styles.forumActionFab, { backgroundColor: colors.primary }]}
            onPress={() => setToolsModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open forum tools"
          >
            <Feather name="grid" size={19} color="#FFFFFF" />
            <AppText style={styles.forumActionFabText}>Forum tools</AppText>
          </AppTouchableOpacity>
        )}
      </AppView>

      <Modal
        visible={toolsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setToolsModalVisible(false)}
      >
        <AppView style={styles.toolsOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setToolsModalVisible(false)}
            accessibilityLabel="Close forum tools"
          />
          <AppView style={[styles.toolsSheet, { backgroundColor: '#FFFFFF' }]}>
            <AppView style={styles.toolsSheetHandle} />
            <AppView style={styles.toolsSheetHeader}>
              <AppView style={{ flex: 1 }}>
                <AppText style={[styles.toolsSheetTitle, { color: colors.text }]}>Forum tools</AppText>
                <AppText style={[styles.toolsSheetSubtitle, { color: colors.textLight }]}>
                  Choose what you want to explore
                </AppText>
              </AppView>
              <AppTouchableOpacity
                style={styles.toolsCloseButton}
                onPress={() => setToolsModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close forum tools"
              >
                <Feather name="x" size={20} color={colors.text} />
              </AppTouchableOpacity>
            </AppView>

            <AppTouchableOpacity
              style={[styles.toolsCreateButton, { backgroundColor: colors.primary }]}
              onPress={() => handleFabAction('create')}
              accessibilityRole="button"
            >
              <Feather name="edit-3" size={19} color="#FFFFFF" />
              <AppText style={styles.toolsCreateButtonText}>Create a post</AppText>
            </AppTouchableOpacity>

            <AppText style={[styles.toolsSectionTitle, { color: colors.textLight }]}>YOUR ACTIVITY</AppText>
            <AppTouchableOpacity
              style={[styles.toolsActionRow, { borderColor: colors.border }]}
              onPress={() => handleFabAction('saved')}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="bookmark-outline" size={21} color={colors.primary} />
              <AppText style={[styles.toolsActionText, { color: colors.text }]}>Saved posts</AppText>
              <Feather name="chevron-right" size={18} color={colors.textLight} />
            </AppTouchableOpacity>
            <AppTouchableOpacity
              style={[styles.toolsActionRow, { borderColor: colors.border }]}
              onPress={() => handleFabAction('interested')}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="heart-outline" size={21} color={colors.primary} />
              <AppText style={[styles.toolsActionText, { color: colors.text }]}>Interested posts</AppText>
              <Feather name="chevron-right" size={18} color={colors.textLight} />
            </AppTouchableOpacity>
            <AppTouchableOpacity
              style={[styles.toolsActionRow, { borderColor: colors.border }]}
              onPress={() => handleFabAction('uninterested')}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="minus-circle-outline" size={21} color={colors.primary} />
              <AppText style={[styles.toolsActionText, { color: colors.text }]}>Not interested</AppText>
              <Feather name="chevron-right" size={18} color={colors.textLight} />
            </AppTouchableOpacity>

            <AppText style={[styles.toolsSectionTitle, { color: colors.textLight }]}>COMMUNITY</AppText>
            <AppTouchableOpacity
              style={[styles.toolsActionRow, { borderColor: colors.border }]}
              onPress={() => handleFabAction('users')}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="account-group-outline" size={21} color={colors.primary} />
              <AppText style={[styles.toolsActionText, { color: colors.text }]}>Find farmers</AppText>
              <Feather name="chevron-right" size={18} color={colors.textLight} />
            </AppTouchableOpacity>
          </AppView>
        </AppView>
      </Modal>

      {/* Create Thread Modal */}
      <Modal
        visible={createModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <AppSafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
          <AppView style={[styles.header, { backgroundColor: colors.primary }]}>
            <AppTouchableOpacity
              style={styles.backButton}
              onPress={() => setCreateModalVisible(false)}
            >
              <Feather name="x" size={28} color="#FFFFFF" />
            </AppTouchableOpacity>
            <AppText style={styles.headerTitle}>Create Discussion</AppText>
            <AppView style={{ width: 40 }} />
          </AppView>

          <ScrollView style={styles.modalContent} contentContainerStyle={styles.createModalContent}>
            <AppView style={styles.createHeroCard}>
              <AppView style={styles.createHeroIconWrap}>
                <MaterialCommunityIcons name="forum-outline" size={20} color={colors.primary} />
              </AppView>
              <AppView style={{ flex: 1 }}>
                <AppText style={[styles.createHeroTitle, { color: colors.text }]}>Start A Helpful Discussion</AppText>
                <AppText style={[styles.createHeroSub, { color: colors.textLight }]}>
                  Keep posts clear, respectful, and related to black pepper farming.
                </AppText>
              </AppView>
            </AppView>

            <AppView style={[styles.createSectionCard, { borderColor: colors.border }]}>
              <AppText style={[styles.label, { color: colors.text }]}>Question or tip</AppText>
              <AppTextInput
                style={[styles.input, styles.createInput, { borderColor: colors.border, color: colors.text }]}
                placeholder="For example: Why are my pepper leaves turning yellow?"
                placeholderTextColor={colors.textLight}
                value={newThreadTitle}
                onChangeText={setNewThreadTitle}
                maxLength={200}
              />
              <AppText style={[styles.charCount, styles.createCounter, { color: colors.textLight }]}>
                {newThreadTitle.length}/200
              </AppText>
            </AppView>

            <AppView style={[styles.createSectionCard, { borderColor: colors.border }]}>
              <AppText style={[styles.label, { color: colors.text }]}>Add details (required)</AppText>
              <AppTextInput
                style={[styles.input, styles.textArea, styles.createInput, { borderColor: colors.border, color: colors.text }]}
                placeholder="Tell us what happened, such as when it started or what you tried."
                placeholderTextColor={colors.textLight}
                value={newThreadDesc}
                onChangeText={setNewThreadDesc}
                multiline
                numberOfLines={6}
                maxLength={300}
              />
              <AppText style={[styles.charCount, styles.createCounter, { color: colors.textLight }]}>
                {newThreadDesc.length}/300
              </AppText>

            </AppView>

            <AppView style={[styles.createSectionCard, { borderColor: colors.border }]}>
              <AppText style={[styles.label, { color: colors.text, marginBottom: 10 }]}>Add Photos (optional)</AppText>
              <AppView style={styles.createMediaRow}>
                <AppTouchableOpacity style={[styles.createMediaButton, { backgroundColor: colors.primary }]} onPress={pickThreadImagesFromGallery}>
                  <Feather name="image" size={17} color="#FFFFFF" />
                  <AppText style={styles.replyAddButtonText}>Gallery</AppText>
                </AppTouchableOpacity>
                <AppTouchableOpacity style={[styles.createMediaButton, { backgroundColor: colors.primary }]} onPress={pickThreadImageFromCamera}>
                  <Feather name="camera" size={17} color="#FFFFFF" />
                  <AppText style={styles.replyAddButtonText}>Camera</AppText>
                </AppTouchableOpacity>
              </AppView>

              {newThreadImages.length > 0 && (
                <AppView style={[styles.replyPreviewGrid, styles.createPreviewWrap]}>
                  {renderImageGrid(
                    newThreadImages.map(img => ({ uri: img.uri })),
                    width - 56
                  )}
                  <AppView style={{ position: 'absolute', top: 8, right: 6, zIndex: 10, flexDirection: 'column', gap: 8 }}>
                    {newThreadImages.map((img, idx) => (
                      <AppTouchableOpacity
                        key={`badge-${idx}`}
                        style={styles.removeBadge}
                        onPress={() => removeThreadImageAt(idx)}
                      >
                        <Feather name="x" size={14} color="#FFFFFF" />
                      </AppTouchableOpacity>
                    ))}
                  </AppView>
                </AppView>
              )}
            </AppView>

            <AppTouchableOpacity
              style={[styles.submitButton, styles.createSubmitButton, { backgroundColor: colors.primary }]}
              onPress={handleCreateThread}
              disabled={postingThread}
            >
              {postingThread ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Feather name="send" size={19} color="#FFFFFF" />
                  <AppText style={styles.submitButtonText}>Post Discussion</AppText>
                </>
              )}
            </AppTouchableOpacity>
          </ScrollView>
        </AppSafeAreaView>
      </Modal>

      {/* Thread Detail Modal */}
      <Modal
        visible={threadDetailVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setThreadDetailVisible(false)}
      >
        <AppSafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
          <AppView style={[styles.header, { backgroundColor: colors.primary }]}>
            <AppTouchableOpacity
              style={styles.backButton}
              onPress={() => setThreadDetailVisible(false)}
            >
              <Feather name="chevron-left" size={28} color="#FFFFFF" />
            </AppTouchableOpacity>
            <AppText style={styles.headerTitle} numberOfLines={1}>
              Post Details
            </AppText>
            <AppView style={{ width: 40 }} />
          </AppView>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {loadingPosts ? (
              <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
            ) : (
              <>
                {/* Thread Info */}
                {selectedThread && (
                  <AppView style={[styles.threadInfoCard, { borderColor: colors.border }]}>
                    <AppView style={styles.threadHeader}>
                      <Image
                        source={{ uri: selectedThread.createdBy?.avatar?.url || 'https://via.placeholder.com/40' }}
                        style={styles.threadAvatar}
                      />
                      <AppView style={styles.threadIdentityBlock}>
                        <AppText style={[styles.threadAuthor, { color: colors.text }]}>
                          {selectedThread.createdBy?.name || 'User'}
                        </AppText>
                        <AppText style={[styles.threadTime, { color: colors.textLight }]}>
                          {getRelativeTime(selectedThread.createdAt)}
                        </AppText>
                        <AppText style={[styles.threadTitleInline, { color: colors.text }]}>
                          {selectedThread.title}
                        </AppText>
                      </AppView>
                    </AppView>

                    <AppText style={[styles.threadDesc, { color: colors.textLight, marginTop: 4, marginBottom: 12 }]}>
                      {selectedThread.description}
                    </AppText>
                    {renderImageGrid(
                      Array.isArray(selectedThread?.images) && selectedThread.images.length > 0
                        ? selectedThread.images
                        : (selectedThread?.thumbnail?.url || selectedThread?.imageUrl
                            ? [selectedThread?.thumbnail?.url || selectedThread?.imageUrl]
                            : []),
                      width - 64
                    )}
                    <AppView style={styles.threadActions}>
                      <AppTouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleLikeThread(selectedThread)}
                      >
                        <AppView style={[
                          styles.likeIconBadge,
                          hasUserLiked(selectedThread) ? styles.likeIconBadgeActive : styles.likeIconBadgeIdle,
                        ]}>
                          <MaterialCommunityIcons
                            name={hasUserLiked(selectedThread) ? "thumb-up" : "thumb-up-outline"}
                            size={14}
                            color={hasUserLiked(selectedThread) ? '#2563EB' : '#FFFFFF'}
                          />
                        </AppView>
                        <AppText style={[styles.actionText, hasUserLiked(selectedThread) && styles.footerActionTextActive]}>
                          {hasUserLiked(selectedThread) ? 'Liked' : 'Like'} ({selectedThread.likesCount || 0})
                        </AppText>
                      </AppTouchableOpacity>
                      <AppView style={styles.actionButton}>
                        <MaterialCommunityIcons name="comment-outline" size={20} color={colors.textLight} />
                        <AppText style={styles.actionText}>
                          Comment ({threadPosts?.length || 0})
                        </AppText>
                      </AppView>
                    </AppView>
                  </AppView>
                )}

                {/* Replies */}
                <AppText style={[styles.repliesTitle, { color: colors.text }]}>
                  Replies ({threadPosts.length})
                </AppText>
                {threadPosts.length === 0 ? (
                  <AppView style={styles.emptyState}>
                    <AppText style={[styles.emptyText, { color: colors.textLight }]}>
                      No replies yet. Be the first!
                    </AppText>
                  </AppView>
                ) : (
                  <AppView>
                    {threadPosts.map((post) => (
                      <AppView key={post._id} style={[styles.replyCard, { borderColor: colors.border }]}>
                        <AppView style={styles.replyHeader}>
                          <AppText style={[styles.replyAuthor, { color: colors.primary }]}>
                            {post.createdBy?.name || 'User'}
                          </AppText>
                          <AppText style={[styles.replyDate, { color: colors.textLight }]}>
                            {new Date(post.createdAt).toLocaleDateString()}
                          </AppText>
                        </AppView>
                        <AppText style={[styles.replyContent, { color: colors.text }]}>
                          {post.content}
                        </AppText>
                        {renderImageGrid(Array.isArray(post?.images) ? post.images : [])}
                        <AppView style={styles.replyFooter}>
                          <AppTouchableOpacity
                            style={styles.replyLikeButton}
                            onPress={() => handleLikePost(post)}
                          >
                            <MaterialCommunityIcons
                              name={hasUserLikedPost(post) ? "thumb-up" : "thumb-up-outline"}
                              size={16}
                              color={hasUserLikedPost(post) ? '#2563EB' : colors.textLight}
                            />
                            <AppText style={[styles.replyLikeText, { color: colors.textLight }]}>
                              {hasUserLikedPost(post) ? 'Liked' : 'Like'} ({post.likesCount || 0})
                            </AppText>
                          </AppTouchableOpacity>
                          <AppTouchableOpacity
                            style={styles.replyLikeButton}
                            onPress={() => {
                              // Mention user in reply input
                              setNewPostContent(`@${post.createdBy?.name || 'User'} `);
                            }}
                          >
                            <AppText style={[styles.replyLikeText, { color: colors.textLight }]}>Reply</AppText>
                          </AppTouchableOpacity>
                        </AppView>
                      </AppView>
                    ))}
                  </AppView>
                )}

                <AppView style={{ height: 100 }} />
              </>
            )}
          </ScrollView>

          {/* Reply Composer */}
          <AppView
            style={[
              styles.replyComposer,
              {
                borderTopColor: colors.border,
                backgroundColor: '#FFFFFF',
                paddingBottom: Platform.OS === 'ios' ? 20 : 0,
                flexDirection: 'column', // Changed to column to stack buttons and input
                alignItems: 'stretch',
              }
            ]}
          >
            {/* Image Previews */}
            {replyImages.length > 0 && (
              <AppView style={styles.replyPreviewGrid}>
                {replyImages.length === 1 ? (
                  <AppView style={{ position: 'relative', width: 100, height: 100, marginBottom: 8 }}>
                    <Image source={{ uri: replyImages[0].uri }} style={{ width: '100%', height: '100%', borderRadius: 8 }} />
                    <AppTouchableOpacity style={[styles.removeBadge, { position: 'absolute', top: 4, right: 4 }]} onPress={() => removeReplyImageAt(0)}>
                      <Feather name="x" size={14} color="#FFFFFF" />
                    </AppTouchableOpacity>
                  </AppView>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                    {replyImages.map((img, idx) => (
                      <AppView key={idx} style={{ marginRight: 8, position: 'relative' }}>
                        <Image source={{ uri: img.uri }} style={{ width: 100, height: 100, borderRadius: 8 }} />
                        <AppTouchableOpacity style={[styles.removeBadge, { position: 'absolute', top: 4, right: 4 }]} onPress={() => removeReplyImageAt(idx)}>
                          <Feather name="x" size={14} color="#FFFFFF" />
                        </AppTouchableOpacity>
                      </AppView>
                    ))}
                  </ScrollView>
                )}
              </AppView>
            )}

            <AppView style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {/* Camera/Photo Buttons as Icons */}
              <AppTouchableOpacity onPress={pickReplyImagesFromGallery} style={{ padding: 8 }}>
                <Feather name="image" size={24} color={colors.primary} />
              </AppTouchableOpacity>
              <AppTouchableOpacity onPress={pickReplyImageFromCamera} style={{ padding: 8 }}>
                <Feather name="camera" size={24} color={colors.primary} />
              </AppTouchableOpacity>

              <AppTextInput
                style={[styles.replyInput, { borderColor: colors.border, color: colors.text, maxHeight: 100 }]}
                placeholder="Write a reply..."
                placeholderTextColor={colors.textLight}
                value={newPostContent}
                onChangeText={setNewPostContent}
                multiline
              />

              <AppTouchableOpacity
                style={[styles.replySubmitButton, { backgroundColor: colors.primary }]}
                onPress={handleCreateReply}
                disabled={postingReply}
              >
                {postingReply ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Feather name="send" size={20} color="#FFFFFF" />
                )}
              </AppTouchableOpacity>
            </AppView>
          </AppView>
        </AppSafeAreaView>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={reportModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setReportModalVisible(false)}
      >
        <AppView style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
          <AppView style={[styles.reportModalContent, { backgroundColor: '#FFFFFF' }]}>
            <AppView style={[styles.reportHeader, { borderBottomColor: colors.border }]}>
              <AppText style={[styles.reportTitle, { color: colors.text }]}>Report Post</AppText>
              <AppTouchableOpacity onPress={() => setReportModalVisible(false)}>
                <Feather name="x" size={24} color={colors.text} />
              </AppTouchableOpacity>
            </AppView>

            <ScrollView style={styles.reportBody}>
              <AppText style={[styles.reportLabel, { color: colors.text }]}>Reason for report</AppText>
              <AppTextInput
                style={[styles.reportInput, { borderColor: colors.border, color: colors.text }]}
                placeholder="Explain why you're reporting this post..."
                placeholderTextColor={colors.textLight}
                value={reportReason}
                onChangeText={setReportReason}
                multiline
                numberOfLines={5}
                maxLength={500}
              />
              <AppText style={[styles.charCount, { color: colors.textLight }]}>
                {reportReason.length}/500
              </AppText>
            </ScrollView>

            <AppView style={styles.reportActions}>
              <AppTouchableOpacity
                style={[styles.reportButton, { backgroundColor: colors.border }]}
                onPress={() => setReportModalVisible(false)}
              >
                <AppText style={[styles.reportButtonText, { color: colors.text }]}>Cancel</AppText>
              </AppTouchableOpacity>
              <AppTouchableOpacity
                style={[styles.reportButton, { backgroundColor: colors.danger }]}
                onPress={handleSubmitReport}
                disabled={submittingReport}
              >
                {submittingReport ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <AppText style={[styles.reportButtonText, { color: '#FFFFFF' }]}>Submit Report</AppText>
                )}
              </AppTouchableOpacity>
            </AppView>
          </AppView>
        </AppView>
      </Modal>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 20,
  },
  scrollContentWithActionFab: {
    paddingBottom: 100,
  },
  forumViewSwitch: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 4,
    borderRadius: 13,
    gap: 4,
  },
  forumViewButton: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forumViewButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  basicIntroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 12,
    marginBottom: 16,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  basicIntroCopy: {
    flex: 1,
  },
  basicIntroTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  basicIntroText: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  forumActionFab: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 17,
    marginRight: 16,
    borderRadius: 25,
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  forumActionFabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    right: 0,
    alignItems: 'flex-end',
    width: '100%',
    paddingRight: 0,
    zIndex: 9999, // Ensure it's on top
  },
  headerCard: {
    flexDirection: 'row',
    padding: 18,
    margin: 12,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    elevation: 5,
    shadowColor: '#0D2818',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  headerContent: {
    marginLeft: 12,
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 4,
    letterSpacing: 0.2,
  },
  searchContainer: {
    paddingHorizontal: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#0D2818',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  searchClear: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F3',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  createButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  categoriesContainer: {
    marginBottom: 16,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 22,
    marginRight: 8,
    borderWidth: 1.2,
  },
  categoryTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  threadsList: {
    paddingHorizontal: 12,
  },
  threadCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 15,
    marginBottom: 18,
    borderWidth: 1,
    elevation: 5,
    shadowColor: '#0D2818',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    position: 'relative',
    overflow: 'visible',
  },
  threadCardMenuOpen: {
    zIndex: 1200,
    elevation: 20,
  },
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  threadAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  threadIdentityBlock: {
    flex: 1,
  },
  threadTitle: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
  },
  threadAuthor: {
    fontSize: 15, // Increased font size
    fontWeight: '700',
  },
  threadTime: {
    fontSize: 12,
    marginTop: 2,
  },
  threadCategory: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  thumbnailBox: {
    width: '100%',
    marginTop: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: 0,
    paddingBottom: '56.25%',
    backgroundColor: '#EEF2F7',
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  threadDesc: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 10,
  },
  threadFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E8F1EC',
    gap: 10,
  },
  threadMeta: {
    fontSize: 11,
  },
  threadTitleInline: {
    fontSize: 18,
    marginTop: 7,
    fontWeight: '800',
    lineHeight: 24,
    letterSpacing: 0.2,
  },
  loadMoreButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  loadMoreText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 12,
    marginTop: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 2,
  },
  backButton: {
    padding: 8,
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  createModalContent: {
    paddingBottom: 28,
    gap: 12,
  },
  createHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E8DF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 4,
  },
  createHeroIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF6F2',
  },
  createHeroTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  createHeroSub: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  createSectionCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  createInput: {
    backgroundColor: '#FAFCFB',
    borderRadius: 12,
  },
  createCounter: {
    textAlign: 'right',
    marginBottom: 0,
  },
  createMediaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  createMediaButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 7,
  },
  createPreviewWrap: {
    marginTop: 10,
  },
  createSubmitButton: {
    marginTop: 2,
    borderRadius: 14,
    paddingVertical: 14,
    elevation: 4,
    shadowColor: '#1B4D3E',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  textArea: {
    textAlignVertical: 'top',
    minHeight: 100,
  },
  charCount: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 12,
  },
  validationBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginVertical: 12,
  },
  validationText: {
    fontSize: 12,
    fontWeight: '600',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 24,
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  threadInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#DCEBE3',
    shadowColor: '#103126',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  threadInfoFooter: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  infoText: {
    fontSize: 12,
  },
  threadActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBE9E1',
    backgroundColor: '#F8FCFA',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#24453C',
  },
  repliesTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginHorizontal: 16,
    marginBottom: 12,
  },
  replyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  replyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  replyAuthor: {
    fontSize: 12,
    fontWeight: '700',
  },
  replyDate: {
    fontSize: 11,
  },
  replyContent: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 8,
  },
  replyLikeButton: {
    paddingVertical: 4,
  },
  replyLikeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  replyComposer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  replyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    maxHeight: 60,
  },
  replySubmitButton: {
    padding: 10,
    borderRadius: 8,
  },
  imageGridRow: {
    marginTop: 10,
    marginBottom: 10,
    marginHorizontal: 12
  },
  imageTile: {
    borderRadius: 12
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  imageOverlayText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700'
  },
  replyAddButtons: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 8
  },
  replyAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20
  },
  replyAddButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600'
  },
  replyPreviewGrid: {
    marginHorizontal: 12,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  removeBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#00000088',
    alignItems: 'center',
    justifyContent: 'center'
  },
  userCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
  },
  userEmail: {
    fontSize: 12,
    marginTop: 4,
  },
  friendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  friendButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  friendRequestsBell: {
    position: 'relative',
    padding: 8,
  },
  requestBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  requestCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  requestActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  requestActionButtonText: {
    fontWeight: '600',
    fontSize: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  menuButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF5F1',
    borderWidth: 1,
    borderColor: '#D7E6DE',
  },
  menuButtonCompact: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4F8F6',
  },
  menuDropdownWrap: {
    position: 'absolute',
    top: 46,
    right: 8,
    zIndex: 9999,
  },
  menuDropdown: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    minWidth: 180,
    elevation: 14,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    paddingVertical: 6,
  },
  menuDropdownNoImage: {
    maxHeight: 220,
  },
  menuOptionsScrollable: {
    maxHeight: 170,
  },
  menuOptionsContent: {
    paddingBottom: 2,
  },
  menuHeader: {
    paddingHorizontal: 14,
    paddingBottom: 8,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E6EFEA',
  },
  menuHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10,
    marginHorizontal: 6,
    marginVertical: 2,
    borderRadius: 11,
    backgroundColor: '#F7FBF9',
  },
  menuOptionDanger: {
    backgroundColor: '#FFF3F4',
  },
  menuOptionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  toolsOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  toolsSheet: {
    maxHeight: '85%',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 30,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    elevation: 20,
  },
  toolsSheetHandle: {
    width: 42,
    height: 4,
    alignSelf: 'center',
    marginBottom: 16,
    borderRadius: 2,
    backgroundColor: '#D4E5DD',
  },
  toolsSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  toolsSheetTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  toolsSheetSubtitle: {
    fontSize: 13,
    marginTop: 3,
  },
  toolsCloseButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: '#F1F6F3',
  },
  toolsCreateButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 14,
  },
  toolsCreateButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  toolsSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 16,
    marginBottom: 8,
  },
  toolsActionRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
  },
  toolsActionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  reportModalContent: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '80%',
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  reportBody: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  reportLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  reportInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  reportActions: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  reportButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  reportButtonText: {
    fontWeight: '700',
    fontSize: 14,
  },
  tabsContainer: {
    marginVertical: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    gap: 6,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    elevation: 2,
    gap: 12,
  },
  userAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  userEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  userStatus: {
    fontSize: 11,
  },
  friendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  friendButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  rightDrawer: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(0,0,0,0.08)',
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 24,
    shadowOffset: { width: -4, height: 0 },
    paddingTop: 12,
  },
  backdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  drawerHeader: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  drawerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1B1B1B',
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 16,
    gap: 12,
  },
  drawerItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1B1B1B',
  },
  threadAuthor: {
    fontSize: 15,
    fontWeight: '800',
  },
  threadTime: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBE9E1',
    backgroundColor: '#F8FCFA',
    flex: 1,
  },
  likeIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likeIconBadgeActive: {
    backgroundColor: '#EAF0FF',
  },
  likeIconBadgeIdle: {
    backgroundColor: '#1B4D3E',
  },
  footerActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#24453C',
  },
  footerActionTextActive: {
    color: '#2563EB',
  },
});


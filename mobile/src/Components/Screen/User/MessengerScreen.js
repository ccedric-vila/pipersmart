import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppTextInput from '../../shared/AppTextInput';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Dimensions,
  Keyboard,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { getToken, getUser } from '../../utils/helpers';
import MobileHeader from '../../shared/MobileHeader';

const { width } = Dimensions.get('window');

const EMOJI_REACTIONS = [
  { emoji: 'like', label: '👍' },
  { emoji: 'heart', label: '❤️' },
  { emoji: 'haha', label: '😂' },
  { emoji: 'angry', label: '😠' },
  { emoji: 'sad', label: '😢' }
];

const isLegacyReservationNotice = (message) =>
  typeof message?.content === 'string' &&
  message.content.startsWith('Sale recorded: ') &&
  message.content.includes('The stock is reserved.');

export default function MessengerScreen({ navigation, route }) {
  const [chats, setChats] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [marketplaceTransactions, setMarketplaceTransactions] = useState([]);
  const [loadingMarketplaceTransactions, setLoadingMarketplaceTransactions] = useState(false);
  const [marketplaceTransactionsError, setMarketplaceTransactionsError] = useState('');
  const [transactionQuantity, setTransactionQuantity] = useState('');
  const [transactionFormVisible, setTransactionFormVisible] = useState(false);
  const [creatingTransaction, setCreatingTransaction] = useState(false);
  const [transactionActionId, setTransactionActionId] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showEmojiReaction, setShowEmojiReaction] = useState(null); // messageId of message to react to
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSlideAnim] = useState(new Animated.Value(-300));
  const flatListRef = useRef(null);
  const isAtBottomRef = useRef(true);
  const shouldScrollToLatestRef = useRef(false);
  const firstScrollDoneRef = useRef(false);
  const marketplaceContactRequestRef = useRef(null);
  const marketplaceOpenChatRequestRef = useRef(null);

  const openDrawer = () => {
    setDrawerOpen(true);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const closeDrawer = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: -300,
      duration: 300,
      useNativeDriver: false,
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
    danger: '#E74C3C',
    message: '#EEF4FF',
    messageSent: '#DCFCE7',
  };

  const sortMessagesAsc = (items = []) => {
    if (!Array.isArray(items)) return [];
    return [...items].sort((a, b) => {
      const ta = new Date(a?.createdAt).getTime() || 0;
      const tb = new Date(b?.createdAt).getTime() || 0;
      return ta - tb;
    });
  };

  const scrollToLatest = (animated = true) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd({ animated });
    });
  };

  useEffect(() => {
    const initialize = async () => {
      const user = await getUser();
      if (user?.id) {
        setCurrentUserId(user.id);
      }
      if (user?.role) {
        setCurrentUserRole(user.role);
      }
      await fetchChats();
      await fetchFriends();
    };
    initialize();

    const interval = setInterval(async () => {
      await fetchChats();
      await fetchFriends();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedChat) {
      setMessages([]);
      setLoadingMessages(true);
      setMarketplaceTransactions([]);
      setMarketplaceTransactionsError('');
      setTransactionQuantity('');
      setTransactionFormVisible(false);
      setShowJumpToLatest(false);
      isAtBottomRef.current = true;
      shouldScrollToLatestRef.current = true;
      firstScrollDoneRef.current = false;

      fetchMessages(selectedChat._id);
      const interval = setInterval(() => fetchMessages(selectedChat._id), 3000); // Refresh messages every 3 seconds
      let transactionInterval;
      if (selectedChat.marketplaceContact) {
        fetchMarketplaceTransactions(selectedChat._id, true);
        transactionInterval = setInterval(
          () => fetchMarketplaceTransactions(selectedChat._id),
          5000
        );
      }
      return () => {
        clearInterval(interval);
        if (transactionInterval) clearInterval(transactionInterval);
      };
    }
  }, [selectedChat]);

  useEffect(() => {
    if (!selectedChat || messages.length === 0) return;
    if (shouldScrollToLatestRef.current || isAtBottomRef.current) {
      scrollToLatest(firstScrollDoneRef.current);
      shouldScrollToLatestRef.current = false;
      firstScrollDoneRef.current = true;
      setShowJumpToLatest(false);
    }
  }, [messages, selectedChat?._id]);

  const fetchChats = async () => {
    try {
      const token = await getToken();
      const response = await axios.get('/api/v1/chat/all', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data?.data) {
        setChats(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching chats:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMarketplaceTransactions = async (chatId, showLoading = false) => {
    if (showLoading) setLoadingMarketplaceTransactions(true);
    try {
      const token = await getToken();
      const response = await axios.get(
        `/api/v1/marketplace/conversations/${chatId}/transactions`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!Array.isArray(response.data?.transactions)) {
        throw new Error('The transaction confirmations could not be loaded.');
      }
      setMarketplaceTransactions(
        response.data.transactions.filter((transaction) =>
          ['awaiting_buyer_confirmation', 'completed', 'declined', 'cancelled'].includes(transaction.status) &&
          transaction.listingAutoMarkedSold === undefined
        )
      );
      setMarketplaceTransactionsError('');
    } catch (error) {
      console.error('Error fetching marketplace transaction confirmations:', error);
      setMarketplaceTransactionsError(
        error.response?.data?.message || error.message || 'Could not load transaction confirmations.'
      );
    } finally {
      if (showLoading) setLoadingMarketplaceTransactions(false);
    }
  };

  const createMarketplaceTransaction = async () => {
    const quantity = Number(transactionQuantity);
    const listingId = selectedChat?.marketplaceListing?._id;
    if (!listingId || !Number.isFinite(quantity) || quantity <= 0) {
      Alert.alert('Check the quantity', 'Enter a quantity greater than zero for this listing.');
      return;
    }

    setCreatingTransaction(true);
    try {
      const token = await getToken();
      const response = await axios.post(
        `/api/v1/marketplace/conversations/${selectedChat._id}/transactions`,
        { listingId, quantity },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setTransactionQuantity('');
      setTransactionFormVisible(false);
      await fetchMarketplaceTransactions(selectedChat._id);
      await fetchChats();
      Alert.alert(
        'Transaction submitted',
        response.data?.message || 'The buyer can now confirm the transaction. Stock will be deducted after confirmation.'
      );
    } catch (error) {
      console.error('Error submitting marketplace transaction:', error);
      Alert.alert(
        'Could not submit transaction',
        error.response?.data?.message || error.message || 'Please try again.'
      );
    } finally {
      setCreatingTransaction(false);
    }
  };

  const updateMarketplaceTransaction = async (transactionId, action, body = {}) => {
    setTransactionActionId(transactionId);
    try {
      const token = await getToken();
      const response = await axios.patch(
        `/api/v1/marketplace/transactions/${transactionId}/${action}`,
        body,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchMarketplaceTransactions(selectedChat._id);
      await fetchChats();
      if (response.data?.notificationWarning) {
        Alert.alert(
          'Transaction updated',
          response.data.message || 'The transaction was updated, but its chat notification could not be sent.'
        );
      }
    } catch (error) {
      console.error(`Error updating marketplace transaction (${action}):`, error);
      Alert.alert(
        'Could not update transaction',
        error.response?.data?.message || error.message || 'Please try again.'
      );
    } finally {
      setTransactionActionId(null);
    }
  };

  const fetchFriends = async () => {
    try {
      const token = await getToken();
      const response = await axios.get('/api/v1/users/friends', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data?.data) {
        setFriends(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching friends:', error);
    }
  };

  const fetchMessages = async (chatId) => {
    try {
      const token = await getToken();
      const response = await axios.get(`/api/v1/chat/${chatId}/messages?page=1&limit=50`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data?.data) {
        setMessages(
          sortMessagesAsc(response.data.data).filter((message) => !isLegacyReservationNotice(message))
        );
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoadingMessages(false);
    }
  };



  const sendMessage = async () => {
    if ((!messageInput.trim() && !selectedImage) || !selectedChat) return;

    setSendingMessage(true);
    try {
      const token = await getToken();
      const formData = new FormData();

      if (messageInput.trim()) {
        formData.append('content', messageInput);
      }

      if (selectedImage) {
        formData.append('image', {
          uri: selectedImage,
          type: 'image/jpeg',
          name: `chat_${Date.now()}.jpg`,
        });
      }

      const response = await axios.post(
        `/api/v1/chat/${selectedChat._id}/send`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          }
        }
      );

      if (response.data?.data) {
        console.log(`✅ Message sent with ${selectedImage ? 'image' : 'text'}`);
        setMessages((prev) => sortMessagesAsc([...prev, response.data.data]));
        setMessageInput('');
        setSelectedImage(null);
        shouldScrollToLatestRef.current = true;

        // Refresh chats list to show updated lastMessage
        fetchChats();

        setTimeout(() => {
          scrollToLatest(true);
        }, 100);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      console.error('❌ Message failed to send');
      Alert.alert('Error', 'Failed to send message');
    } finally {
      setSendingMessage(false);
    }
  };

  const deleteMessage = async (messageId) => {
    try {
      const token = await getToken();
      await axios.delete(`/api/v1/chat/${messageId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setMessages(messages.filter((msg) => msg._id !== messageId));
      Alert.alert('Success', 'Message deleted');
    } catch (error) {
      console.error('Error deleting message:', error);
      Alert.alert('Error', 'Failed to delete message');
    }
  };

  const startChat = async (userId) => {
    try {
      const token = await getToken();
      const response = await axios.post(`/api/v1/chat/or-create/${userId}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data?.data) {
        const friend = friends.find(f => f._id === userId);
        const chatData = {
          ...response.data.data,
          friend: friend,
        };
        setSelectedChat(chatData);
      }
    } catch (error) {
      console.error('Error starting chat:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to start chat');
    }
  };

  useEffect(() => {
    const requestId = route?.params?.marketplaceContactRequestId;
    const chat = route?.params?.marketplaceChat;
    if (!requestId || !chat || marketplaceContactRequestRef.current === requestId) return;
    marketplaceContactRequestRef.current = requestId;

    const listing = route.params.marketplaceListing;
    setSelectedImage(null);
    setMessages([]);
    setSelectedChat({
      ...chat,
      friend: route.params.marketplaceSeller,
      marketplaceContact: true,
      marketplaceListing: listing,
    });
    setMessageInput(
      chat.lastMessage || !listing?.title
        ? ''
        : `Hi, I'm interested in ${listing.title} listed for ₱${Number(listing.price).toLocaleString('en-PH')} per ${listing.priceUnit}. Is it available?`
    );
  }, [route?.params?.marketplaceContactRequestId]);

  useEffect(() => {
    const requestId = route?.params?.marketplaceOpenChatRequestId;
    const chat = route?.params?.marketplaceOpenChat;
    if (!requestId || !chat || marketplaceOpenChatRequestRef.current === requestId) return;
    marketplaceOpenChatRequestRef.current = requestId;

    setSelectedImage(null);
    setMessages([]);
    setMessageInput('');
    setSelectedChat({
      ...chat,
      friend: chat.friend || chat.participants?.[1],
      marketplaceContact: true,
    });
  }, [route?.params?.marketplaceOpenChatRequestId]);

  const getOtherParticipant = (chat) => {
    if (!chat.participants || !currentUserId) return null;
    return chat.participants.find(p => p._id?.toString() !== currentUserId?.toString());
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled) {
        setSelectedImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const markMessageAsRead = async (messageId) => {
    try {
      const token = await getToken();
      await axios.put(
        `/api/v1/chat/${messageId}/read`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  };

  const addReaction = async (messageId, emoji) => {
    try {
      const token = await getToken();
      const response = await axios.post(
        `/api/v1/chat/${messageId}/react`,
        { emoji },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data?.data) {
        const updatedMessages = messages.map(msg =>
          msg._id === messageId ? response.data.data : msg
        );
        setMessages(updatedMessages);
        setShowEmojiReaction(null);
        console.log(`✅ Reaction ${emoji} added`);
      }
    } catch (error) {
      console.error('Error adding reaction:', error);
      Alert.alert('Error', 'Failed to add reaction');
    }
  };

  const removeReaction = async (messageId) => {
    try {
      const token = await getToken();
      const response = await axios.delete(
        `/api/v1/chat/${messageId}/react`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data?.data) {
        const updatedMessages = messages.map(msg =>
          msg._id === messageId ? response.data.data : msg
        );
        setMessages(updatedMessages);
        console.log('✅ Reaction removed');
      }
    } catch (error) {
      console.error('Error removing reaction:', error);
    }
  };

  const handleMessageListScroll = (event) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const distanceFromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
    const nearBottom = distanceFromBottom <= 90;

    isAtBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowJumpToLatest(false);
    } else if (messages.length > 0) {
      setShowJumpToLatest(true);
    }
  };

  const jumpToLatest = () => {
    isAtBottomRef.current = true;
    setShowJumpToLatest(false);
    scrollToLatest(true);
  };

  // Merge friends with existing chats
  const friendChats = friends.map(friend => {
    const existingChat = chats.find(chat =>
      chat.participants.some(p => p._id.toString() === friend._id.toString())
    );
    return {
      ...existingChat,
      _id: existingChat?._id || friend._id,
      friend: friend,
      participants: existingChat?.participants || [friend],
      lastMessage: existingChat?.lastMessage || '',
      lastMessageTime: existingChat?.lastMessageTime || '',
    };
  });
  const friendIds = new Set(friends.map((friend) => friend._id.toString()));
  const marketplaceContactChats = currentUserId
    ? chats
      .filter((chat) => chat.marketplaceContact && Array.isArray(chat.participants))
      .map((chat) => ({
        ...chat,
        friend: chat.participants.find(
          (participant) => participant._id?.toString() !== currentUserId.toString()
        ),
      }))
      .filter((chat) => chat.friend)
    : [];
  const marketplaceChats = marketplaceContactChats
    .filter((chat) => !friendIds.has(chat.friend._id.toString()));
  const mergedList = [...friendChats, ...marketplaceChats];

  const chatList = route?.params?.marketplaceOnly ? marketplaceContactChats : mergedList;
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const filteredChats = chatList.filter((item) => {
    return item.friend?.name?.toLowerCase().includes(normalizedSearchQuery);
  });

  // Chat List View
  if (!selectedChat) {
    return (
      <AppSafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <MobileHeader navigation={navigation} drawerOpen={drawerOpen} openDrawer={openDrawer} closeDrawer={closeDrawer} drawerSlideAnim={drawerSlideAnim} />

        <AppView style={styles.messagesIntro}>
          <AppText style={[styles.messagesTitle, { color: colors.text }]}>
            {route?.params?.marketplaceOnly ? 'Listing messages' : 'Messages'}
          </AppText>
          <AppText style={[styles.messagesSubtitle, { color: colors.textLight }]}>
            {route?.params?.marketplaceOnly
              ? 'Chat with buyers about your pepper listings.'
              : 'Chat with friends and people from the marketplace.'}
          </AppText>
        </AppView>

        {/* Search */}
        <AppView style={[styles.searchContainer, { borderColor: colors.border }]}>
          <Feather name="search" size={20} color={colors.textLight} />
          <AppTextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder={route?.params?.marketplaceOnly ? 'Search buyers by name' : 'Search by name'}
            placeholderTextColor={colors.textLight}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <AppTouchableOpacity
              style={styles.searchClearButton}
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Feather name="x" size={18} color={colors.textLight} />
            </AppTouchableOpacity>
          )}
        </AppView>

        {/* Chats List */}
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
        ) : filteredChats.length === 0 ? (
          <AppView style={styles.emptyState}>
            <MaterialCommunityIcons name="chat-outline" size={60} color={colors.border} />
            <AppText style={[styles.emptyText, { color: colors.text }]}>
              {normalizedSearchQuery
                ? 'No matching people'
                : route?.params?.marketplaceOnly
                  ? 'No listing messages yet'
                  : 'No conversations yet'}
            </AppText>
            <AppText style={[styles.emptySubtext, { color: colors.textLight }]}>
              {normalizedSearchQuery
                ? 'Try searching for a different name.'
                : route?.params?.marketplaceOnly
                  ? 'Buyer messages about your listings will show here.'
                  : "Start a chat from a farmer's profile or a marketplace listing."}
            </AppText>
          </AppView>
        ) : (
          <FlatList
            data={filteredChats}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => {
              const friend = item.friend;
              return (
                <AppTouchableOpacity
                  style={[
                    styles.chatItem,
                    { borderColor: colors.border, backgroundColor: '#FFFFFF' },
                    item.unreadCount > 0 && styles.chatItemUnread,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${friend?.name || 'Farmer'}. ${item.lastMessage || (item.attachment ? 'Photo shared' : 'Start a conversation')}`}
                  onPress={() => {
                    if (item.lastMessage || item.marketplaceContact) {
                      setSelectedChat(item);
                    } else {
                      startChat(friend._id);
                    }
                  }}
                >
                  <Image
                    source={{
                      uri: friend?.avatar?.url || `https://ui-avatars.com/api/?name=${friend?.name}`,
                    }}
                    style={styles.avatar}
                  />
                  <AppView style={{ flex: 1 }}>
                    <AppText style={[styles.chatName, { color: colors.text }]}>
                      {friend?.name}
                    </AppText>
                    <AppText
                      style={[styles.chatMessage, { color: colors.textLight }]}
                      numberOfLines={1}
                    >
                      {item.lastMessage ? item.lastMessage : (item.attachment ? 'Photo shared' : 'Tap to start a chat')}
                    </AppText>
                  </AppView>
                  <AppView style={styles.chatRightContainer}>
                    <AppText style={[styles.chatTime, { color: colors.textLight }]}>
                      {item.lastMessageTime
                        ? new Date(item.lastMessageTime).toLocaleDateString()
                        : ''}
                    </AppText>
                    {item.unreadCount > 0 && (
                      <AppView style={[styles.unreadBadge, { backgroundColor: colors.danger }]}>
                        <AppText style={styles.unreadText}>{item.unreadCount}</AppText>
                      </AppView>
                    )}
                  </AppView>
                </AppTouchableOpacity>
              );
            }}
            scrollEnabled={true}
          />
        )}
      </AppSafeAreaView>
    );
  }

  // Chat Detail View
  const otherParticipant = selectedChat?.friend || getOtherParticipant(selectedChat);
  const isMarketplaceFarmer = currentUserRole === 'farmer';

  const transactionStatusText = (status) => {
    if (status === 'awaiting_buyer_confirmation') return 'Waiting for the buyer to confirm. Stock has not changed.';
    if (status === 'completed') return 'Both parties confirmed. Stock was deducted from the listing.';
    if (status === 'declined') return 'Buyer did not confirm. Stock was not changed.';
    if (status === 'cancelled') return 'Farmer cancelled. Stock was not changed.';
    return 'Transaction status unavailable.';
  };

  return (
    <AppSafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <MobileHeader navigation={navigation} drawerOpen={drawerOpen} openDrawer={openDrawer} closeDrawer={closeDrawer} drawerSlideAnim={drawerSlideAnim} />

      <AppView style={[styles.chatHeader, { backgroundColor: colors.primary }]}>
        <AppTouchableOpacity onPress={() => setSelectedChat(null)} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#FFFFFF" />
        </AppTouchableOpacity>
        <AppView style={{ flex: 1 }}>
          <AppText style={styles.chatHeaderName}>{otherParticipant?.name}</AppText>
          <AppText style={styles.chatHeaderStatus}>
            {selectedChat.marketplaceContact ? 'About a marketplace listing' : 'Direct conversation'}
          </AppText>
        </AppView>
        <Image
          source={{
            uri: otherParticipant?.avatar?.url || `https://ui-avatars.com/api/?name=${otherParticipant?.name}`,
          }}
          style={styles.headerAvatar}
        />
      </AppView>

      {selectedChat.marketplaceListing && (
        <AppView style={styles.marketplaceChatContext}>
          {selectedChat.marketplaceListing.imageUrl ? (
            <Image
              source={{ uri: selectedChat.marketplaceListing.imageUrl }}
              style={styles.marketplaceChatImage}
            />
          ) : (
            <AppView style={styles.marketplaceChatImagePlaceholder}>
              <Feather name="shopping-bag" size={18} color="#397151" />
            </AppView>
          )}
          <AppView style={styles.marketplaceChatDetails}>
            <AppText style={styles.marketplaceChatLabel}>Marketplace listing</AppText>
            <AppText style={styles.marketplaceChatTitle} numberOfLines={1}>
              {selectedChat.marketplaceListing.title}
            </AppText>
            <AppText style={styles.marketplaceChatPrice}>
              ₱{Number(selectedChat.marketplaceListing.price).toLocaleString('en-PH')} / {selectedChat.marketplaceListing.priceUnit}
            </AppText>
          </AppView>
        </AppView>
      )}

      {selectedChat.marketplaceContact &&
        isMarketplaceFarmer &&
        selectedChat.marketplaceListing?._id &&
        !loadingMarketplaceTransactions &&
        !marketplaceTransactionsError &&
        !marketplaceTransactions.some((transaction) => transaction.status === 'awaiting_buyer_confirmation') && (
          <AppTouchableOpacity
            style={styles.marketplaceRecordButton}
            onPress={() => setTransactionFormVisible(true)}
            activeOpacity={0.85}
          >
            <Feather name="check-circle" size={16} color="#FFFFFF" />
            <AppText style={styles.marketplaceRecordButtonText}>Record a sale</AppText>
          </AppTouchableOpacity>
        )}

      {selectedChat.marketplaceContact && marketplaceTransactions.length > 0 && (
        <AppView style={styles.marketplaceTransactionPanel}>
          <AppView style={styles.marketplaceTransactionHeader}>
            <AppView style={{ flex: 1 }}>
              <AppText style={styles.marketplaceTransactionTitle}>Sale status</AppText>
              <AppText style={styles.marketplaceTransactionSubtitle}>
                The buyer must confirm before stock is reduced. Payment happens outside PiperSmart.
              </AppText>
            </AppView>
          </AppView>

          <ScrollView
            style={styles.marketplaceTransactionList}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {marketplaceTransactions.map((transaction) => {
              const isPending = transaction.status === 'awaiting_buyer_confirmation';
              const busy = transactionActionId === transaction._id;
              return (
                <AppView key={transaction._id} style={styles.marketplaceTransactionCard}>
                  <AppView style={styles.marketplaceTransactionCardHeader}>
                    <AppText style={styles.marketplaceTransactionListing} numberOfLines={1}>
                      {transaction.listingTitle || transaction.listing?.title || selectedChat.marketplaceListing?.title || 'Marketplace item'}
                    </AppText>
                    <AppText style={styles.marketplaceTransactionQuantity}>
                      Qty: {Number(transaction.quantity).toLocaleString()}
                      {transaction.priceUnit || transaction.listing?.priceUnit
                        ? ` ${transaction.priceUnit || transaction.listing.priceUnit}`
                        : ''}
                    </AppText>
                  </AppView>
                  <AppText style={styles.marketplaceTransactionStatus}>
                    {transactionStatusText(transaction.status)}
                  </AppText>

                  {isMarketplaceFarmer && isPending && (
                    <AppView style={styles.marketplaceTransactionActions}>
                      <AppTouchableOpacity
                        style={[styles.marketplaceTransactionButton, styles.marketplaceCancelButton]}
                        onPress={() => Alert.alert(
                          'Cancel this transaction?',
                          'The transaction will be cancelled. Stock has not been changed.',
                          [
                            { text: 'Keep transaction', style: 'cancel' },
                            {
                              text: 'Cancel transaction',
                              style: 'destructive',
                              onPress: () => updateMarketplaceTransaction(transaction._id, 'cancel'),
                            },
                          ]
                        )}
                        disabled={busy}
                        activeOpacity={0.85}
                      >
                        <AppText style={styles.marketplaceCancelButtonText}>Cancel transaction</AppText>
                      </AppTouchableOpacity>
                    </AppView>
                  )}

                  {currentUserRole === 'buyer' && transaction.status === 'awaiting_buyer_confirmation' && (
                    <AppView style={styles.marketplaceTransactionActions}>
                      <AppTouchableOpacity
                        style={[styles.marketplaceTransactionButton, styles.marketplaceCompleteButton]}
                        onPress={() => Alert.alert(
                          'Confirm successful transaction?',
                          'Confirm only if you received the quantity shown. Stock will then be deducted from the listing.',
                          [
                            { text: 'Go back', style: 'cancel' },
                            {
                              text: 'Confirm',
                              onPress: () => updateMarketplaceTransaction(
                                transaction._id,
                                'confirm',
                                { confirmed: true }
                              ),
                            },
                          ]
                        )}
                        disabled={busy}
                        activeOpacity={0.85}
                      >
                        <AppText style={styles.marketplaceCompleteButtonText}>Confirm successful</AppText>
                      </AppTouchableOpacity>
                      <AppTouchableOpacity
                        style={[styles.marketplaceTransactionButton, styles.marketplaceCancelButton]}
                        onPress={() => Alert.alert(
                          'Transaction not completed?',
                          'The transaction will be declined. Stock will remain unchanged.',
                          [
                            { text: 'Go back', style: 'cancel' },
                            {
                              text: 'Not completed',
                              style: 'destructive',
                              onPress: () => updateMarketplaceTransaction(
                                transaction._id,
                                'confirm',
                                { confirmed: false }
                              ),
                            },
                          ]
                        )}
                        disabled={busy}
                        activeOpacity={0.85}
                      >
                        <AppText style={styles.marketplaceCancelButtonText}>Not completed</AppText>
                      </AppTouchableOpacity>
                    </AppView>
                  )}
                </AppView>
              );
            })}
          </ScrollView>
        </AppView>
      )}
      {selectedChat.marketplaceContact && marketplaceTransactionsError ? (
        <AppText style={styles.marketplaceTransactionError}>{marketplaceTransactionsError}</AppText>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Messages */}
        {loadingMessages ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
        ) : (
          <AppView style={styles.messagesArea}>
            <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.messagesListContent}
            ListEmptyComponent={
              <AppView style={styles.messageEmptyState}>
                <MaterialCommunityIcons name="chat-outline" size={42} color={colors.border} />
                <AppText style={[styles.emptyText, { color: colors.text }]}>Start the conversation</AppText>
                <AppText style={[styles.emptySubtext, { color: colors.textLight }]}>
                  Send a message or photo to begin chatting.
                </AppText>
              </AppView>
            }
            onScroll={handleMessageListScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const isSent = item.sender?._id?.toString() === currentUserId?.toString();

              // Mark message as read if it's from other user and not read yet
              if (!isSent && !item.isRead) {
                markMessageAsRead(item._id);
              }

              const userReaction = item.reactions?.find(r => r.userId?._id?.toString() === currentUserId?.toString() || r.userId?.toString() === currentUserId?.toString());
              const reactionCounts = {};
              item.reactions?.forEach(r => {
                reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
              });

              return (
                <AppView style={styles.messageContainer}>
                  <AppView
                    style={[
                      styles.messageWrapper,
                      isSent ? styles.sentMessage : styles.receivedMessage,
                    ]}
                  >
                    {!isSent && (
                      <Image
                        source={{
                          uri: item.sender?.avatar?.url || `https://ui-avatars.com/api/?name=${item.sender?.name}`,
                        }}
                        style={styles.messageAvatar}
                      />
                    )}
                    <AppTouchableOpacity
                      style={[
                        styles.messageBubble,
                        {
                          backgroundColor: isSent ? colors.messageSent : colors.message,
                        },
                      ]}
                      onLongPress={() => {
                        setShowEmojiReaction(item._id);
                      }}
                    >
                      {item.attachment?.url && (
                        <Image
                          source={{ uri: item.attachment.url }}
                          style={styles.attachmentImage}
                          resizeMode="contain"
                        />
                      )}
                      {item.content && (
                        <AppText style={[styles.messageContent, { color: '#000000' }]}>
                          {item.content}
                        </AppText>
                      )}
                      <AppView style={styles.messageFooter}>
                        <AppText style={[styles.messageTime, { color: '#666666' }]}>
                          {new Date(item.createdAt).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })} {new Date(item.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </AppText>
                        {isSent && (
                          <AppText style={[styles.readStatus, { color: '#666666', marginLeft: 4 }]}>
                            {item.isRead ? '✓✓' : '✓'}
                          </AppText>
                        )}
                      </AppView>
                      {item.isEdited && (
                        <AppText style={[styles.editedTag, { color: '#999999' }]}>
                          (edited)
                        </AppText>
                      )}
                    </AppTouchableOpacity>
                  </AppView>

                  {/* Reactions Display */}
                  {Object.keys(reactionCounts).length > 0 && (
                    <AppView style={[styles.reactionsContainer, { justifyContent: isSent ? 'flex-end' : 'flex-start', marginHorizontal: isSent ? 0 : 40 }]}>
                      {Object.entries(reactionCounts).map(([emoji, count]) => {
                        const emojiLabel = EMOJI_REACTIONS.find(e => e.emoji === emoji)?.label || emoji;
                        const showCount = count > 1;
                        return (
                          <AppTouchableOpacity
                            key={emoji}
                            style={[
                              styles.reactionBubble,
                              { backgroundColor: userReaction?.emoji === emoji ? 'rgba(27, 77, 62, 0.2)' : '#f0f0f0' }
                            ]}
                            onPress={() => {
                              if (userReaction?.emoji === emoji) {
                                removeReaction(item._id);
                              } else {
                                addReaction(item._id, emoji);
                              }
                            }}
                          >
                            <AppText style={styles.reactionEmoji}>{emojiLabel}</AppText>
                            {showCount && <AppText style={styles.reactionCount}>{count}</AppText>}
                          </AppTouchableOpacity>
                        );
                      })}
                    </AppView>
                  )}

                  {/* Emoji Reaction Picker */}
                  {showEmojiReaction === item._id && (
                    <AppView style={[styles.emojiPickerContainer, { justifyContent: isSent ? 'flex-end' : 'flex-start', marginHorizontal: isSent ? 0 : 40 }]}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.emojiPicker}>
                        {EMOJI_REACTIONS.map((e) => (
                          <AppTouchableOpacity
                            key={e.emoji}
                            style={styles.emojiOption}
                            onPress={() => {
                              addReaction(item._id, e.emoji);
                              setShowEmojiReaction(null);
                            }}
                          >
                            <AppText style={styles.emojiOptionLabel}>{e.label}</AppText>
                          </AppTouchableOpacity>
                        ))}
                      </ScrollView>
                    </AppView>
                  )}

                  {/* Delete and Cancel Options */}
                  {showEmojiReaction === item._id && item.sender?._id?.toString() === currentUserId?.toString() && (
                    <AppView style={[styles.emojiActionContainer, { justifyContent: isSent ? 'flex-end' : 'flex-start', marginHorizontal: isSent ? 0 : 40 }]}>
                      <AppTouchableOpacity
                        style={[styles.emojiActionBtn, { backgroundColor: '#E74C3C' }]}
                        onPress={() => {
                          Alert.alert('Delete Message?', 'This cannot be undone.', [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => {
                                deleteMessage(item._id);
                                setShowEmojiReaction(null);
                              },
                            },
                          ]);
                        }}
                      >
                        <Feather name="trash-2" size={16} color="#FFFFFF" />
                        <AppText style={styles.emojiActionText}>Delete</AppText>
                      </AppTouchableOpacity>

                      <AppTouchableOpacity
                        style={[styles.emojiActionBtn, { backgroundColor: colors.textLight }]}
                        onPress={() => setShowEmojiReaction(null)}
                      >
                        <Feather name="x" size={16} color="#FFFFFF" />
                        <AppText style={styles.emojiActionText}>Cancel</AppText>
                      </AppTouchableOpacity>
                    </AppView>
                  )}
                </AppView>
              );
            }}
            scrollEnabled={true}
          />
          {showJumpToLatest && (
            <AppTouchableOpacity style={styles.jumpToLatestBtn} onPress={jumpToLatest} activeOpacity={0.9}>
              <Feather name="arrow-down" size={16} color="#FFFFFF" />
              <AppText style={styles.jumpToLatestText}>Latest</AppText>
            </AppTouchableOpacity>
          )}
          </AppView>
        )}

        {/* Image Preview */}
        {selectedImage && (
          <AppView style={styles.imagePreviewContainer}>
            <Image source={{ uri: selectedImage }} style={styles.previewImage} />
            <AppTouchableOpacity
              style={styles.removeImageBtn}
              onPress={() => setSelectedImage(null)}
            >
              <Feather name="x" size={20} color="#FFFFFF" />
            </AppTouchableOpacity>
          </AppView>
        )}

        {/* Message Input */}
        <AppView style={[styles.inputContainer, { borderTopColor: colors.border }]}>
          <AppTouchableOpacity
            style={styles.attachButton}
            onPress={pickImage}
            disabled={uploadingImage}
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
          >
            <Feather name="paperclip" size={20} color={colors.primary} />
          </AppTouchableOpacity>
          <AppTextInput
            style={[styles.messageInput, { color: colors.text, borderColor: colors.border }]}
            placeholder="Type a message..."
            placeholderTextColor={colors.textLight}
            value={messageInput}
            onChangeText={setMessageInput}
            multiline
            maxLength={500}
            accessibilityLabel="Message"
          />
          <AppTouchableOpacity
            style={[styles.sendButton, { backgroundColor: colors.primary }]}
            onPress={sendMessage}
            disabled={sendingMessage || uploadingImage || (!messageInput.trim() && !selectedImage)}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            {sendingMessage || uploadingImage ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Feather name="send" size={20} color="#FFFFFF" />
            )}
          </AppTouchableOpacity>
        </AppView>
      </KeyboardAvoidingView>

      <Modal
        visible={transactionFormVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setTransactionFormVisible(false);
          setTransactionQuantity('');
        }}
      >
        <AppView style={styles.transactionModalOverlay}>
          <AppView style={styles.transactionModalCard}>
            <AppText style={styles.transactionModalEyebrow}>MARKETPLACE SALE</AppText>
            <AppText style={styles.transactionModalTitle}>Enter quantity sold</AppText>
            <AppText style={styles.transactionModalDescription}>
              {selectedChat.marketplaceListing?.title || 'Marketplace item'} · {selectedChat.marketplaceListing?.priceUnit || 'units'}
            </AppText>
            <AppTextInput
              style={styles.transactionModalInput}
              value={transactionQuantity}
              onChangeText={setTransactionQuantity}
              placeholder={`Quantity (${selectedChat.marketplaceListing?.priceUnit || 'units'})`}
              placeholderTextColor="#819187"
              keyboardType="decimal-pad"
              accessibilityLabel="Quantity sold"
              autoFocus
            />
            <AppText style={styles.transactionModalNote}>
              Stock will only be deducted after the buyer confirms.
            </AppText>
            <AppView style={styles.transactionModalActions}>
              <AppTouchableOpacity
                style={styles.transactionModalCancel}
                onPress={() => {
                  setTransactionFormVisible(false);
                  setTransactionQuantity('');
                }}
                disabled={creatingTransaction}
              >
                <AppText style={styles.transactionModalCancelText}>Cancel</AppText>
              </AppTouchableOpacity>
              <AppTouchableOpacity
                style={[
                  styles.transactionModalSubmit,
                  creatingTransaction && styles.marketplaceActionDisabled,
                ]}
                onPress={createMarketplaceTransaction}
                disabled={creatingTransaction}
                activeOpacity={0.85}
              >
                {creatingTransaction ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <AppText style={styles.transactionModalSubmitText}>Send for confirmation</AppText>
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
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  backButton: {
    padding: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0D2818',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  searchClearButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
    fontSize: 14,
  },
  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flexDirection: 'row',
  },
  drawer: {
    width: 300,
    height: '100%',
    paddingTop: 20,
  },
  drawerBackdrop: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    paddingHorizontal: 24,
    textAlign: 'center',
  },
  messagesIntro: {
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 2,
  },
  messagesTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  messagesSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginHorizontal: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderRadius: 16,
    shadowColor: '#0D2818',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  chatItemUnread: {
    borderColor: '#A6D5C0',
    backgroundColor: '#F4FBF8',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: 12,
  },
  chatName: {
    fontSize: 15,
    fontWeight: '800',
  },
  chatMessage: {
    fontSize: 13,
    marginTop: 4,
  },
  chatTime: {
    fontSize: 11,
  },
  chatRightContainer: {
    alignItems: 'flex-end',
    gap: 4,
  },
  unreadBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  chatHeaderName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  chatHeaderStatus: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  marketplaceChatContext: {
    minHeight: 69,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#DDE7E1',
    paddingHorizontal: 13,
    paddingVertical: 8,
    gap: 10,
  },
  marketplaceChatImage: {
    width: 49,
    height: 49,
    borderRadius: 9,
    backgroundColor: '#EAF4EF',
  },
  marketplaceChatImagePlaceholder: {
    width: 49,
    height: 49,
    borderRadius: 9,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marketplaceChatDetails: {
    flex: 1,
  },
  marketplaceChatLabel: {
    color: '#718179',
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 2,
  },
  marketplaceChatTitle: {
    color: '#173F32',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 2,
  },
  marketplaceChatPrice: {
    color: '#198754',
    fontSize: 10,
    fontWeight: '700',
  },
  marketplaceTransactionPanel: {
    backgroundColor: '#F6FAF7',
    borderBottomWidth: 1,
    borderBottomColor: '#DDE7E1',
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 10,
  },
  marketplaceTransactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 7,
  },
  marketplaceTransactionTitle: {
    color: '#173F32',
    fontSize: 12,
    fontWeight: '800',
  },
  marketplaceTransactionSubtitle: {
    color: '#718179',
    fontSize: 9,
    marginTop: 2,
  },
  marketplaceTransactionList: {
    maxHeight: 150,
  },
  marketplaceTransactionCard: {
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    padding: 9,
    marginBottom: 7,
  },
  marketplaceTransactionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  marketplaceTransactionListing: {
    flex: 1,
    color: '#173F32',
    fontSize: 10,
    fontWeight: '800',
  },
  marketplaceTransactionQuantity: {
    color: '#198754',
    fontSize: 10,
    fontWeight: '800',
  },
  marketplaceTransactionStatus: {
    color: '#718179',
    fontSize: 9,
    lineHeight: 13,
    marginTop: 4,
  },
  marketplaceTransactionActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  marketplaceTransactionButton: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  marketplaceCompleteButton: {
    backgroundColor: '#198754',
  },
  marketplaceCompleteButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  marketplaceCancelButton: {
    backgroundColor: '#FFF0EE',
  },
  marketplaceCancelButtonText: {
    color: '#B7463E',
    fontSize: 9,
    fontWeight: '800',
  },
  marketplaceRecordButton: {
    minHeight: 39,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: '#198754',
    paddingHorizontal: 12,
    marginTop: 6,
    gap: 6,
  },
  marketplaceRecordButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  marketplaceActionDisabled: {
    opacity: 0.65,
  },
  marketplaceTransactionError: {
    color: '#B7463E',
    fontSize: 10,
    lineHeight: 15,
    paddingBottom: 7,
  },
  transactionModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 22,
    backgroundColor: 'rgba(0,0,0,0.48)',
  },
  transactionModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  transactionModalEyebrow: {
    color: '#5B8C70',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 5,
  },
  transactionModalTitle: {
    color: '#173F32',
    fontSize: 20,
    fontWeight: '800',
  },
  transactionModalDescription: {
    color: '#718179',
    fontSize: 12,
    marginTop: 5,
    marginBottom: 15,
  },
  transactionModalInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    color: '#173F32',
    fontSize: 14,
    paddingHorizontal: 12,
  },
  transactionModalNote: {
    color: '#718179',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 8,
  },
  transactionModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 9,
    marginTop: 18,
  },
  transactionModalCancel: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#EEF3F0',
  },
  transactionModalCancelText: {
    color: '#486253',
    fontSize: 11,
    fontWeight: '700',
  },
  transactionModalSubmit: {
    minHeight: 42,
    minWidth: 138,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#198754',
  },
  transactionModalSubmitText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  messagesArea: {
    flex: 1,
    backgroundColor: '#F1F6F4',
    position: 'relative',
  },
  messagesListContent: {
    flexGrow: 1,
    paddingTop: 10,
    paddingBottom: 14,
  },
  messageEmptyState: {
    flex: 1,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  jumpToLatestBtn: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 14,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: '#1B4D3E',
    shadowColor: '#0D2818',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  jumpToLatestText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  messageContainer: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  messageWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  sentMessage: {
    justifyContent: 'flex-end',
  },
  receivedMessage: {
    justifyContent: 'flex-start',
  },
  messageAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  messageBubble: {
    maxWidth: width * 0.75,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  messageContent: {
    fontSize: 14,
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  messageTime: {
    fontSize: 10,
  },
  readStatus: {
    fontSize: 10,
  },
  editedTag: {
    fontSize: 9,
    marginTop: 2,
    fontStyle: 'italic',
  },
  attachmentImage: {
    width: width * 0.65,
    height: width * 0.65,
    borderRadius: 8,
    marginBottom: 8,
  },
  reactionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
    gap: 4,
  },
  reactionBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 2,
  },
  reactionEmoji: {
    fontSize: 14,
  },
  reactionCount: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666666',
  },
  emojiPickerContainer: {
    flexDirection: 'row',
    marginTop: 8,
  },
  emojiPicker: {
    flexDirection: 'row',
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  emojiOption: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  emojiOptionLabel: {
    fontSize: 18,
  },
  emojiActionContainer: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 8,
  },
  emojiActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  emojiActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  imagePreviewContainer: {
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 8,
    position: 'relative',
  },
  previewImage: {
    width: 120,
    height: 120,
    borderRadius: 8,
    resizeMode: 'contain',
  },
  removeImageBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#E74C3C',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  attachButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ECF5F1',
  },
  messageInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    borderWidth: 1,
    maxHeight: 100,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#0D2818',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});

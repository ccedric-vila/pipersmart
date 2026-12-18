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
  FlatList,
  Image,
  Dimensions,
  Animated,
  TextInput,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { logout, getUser, getToken } from '../../utils/helpers';
import MobileHeader from '../../shared/MobileHeader';
import { exportAsPDF, exportAsWord } from '../../../utils/exportService';
import {
  getPeppercornHealthBand,
  getPeppercornQualityGrade,
} from '../../../utils/peppercornHealth';

const { width } = Dimensions.get('window');

const bungaLogo = require('../../../../picsbl/logowalangbg.png');
const isNewPeppercornClass = (className) => !!getPeppercornHealthBand(className);
const getActivityQualityGrade = (activity) => (
  activity.results?.market_grade && activity.results.market_grade !== 'Unknown'
    ? activity.results.market_grade
    : getPeppercornQualityGrade(activity.results?.class)
);
const getHealthBandLabel = (className) => {
  const healthBand = getPeppercornHealthBand(className);
  if (!healthBand) return null;

  const healthLabels = { A: 'Good', B: 'Fair', C: 'Poor' };
  return `${healthLabels[healthBand.grade]} (${healthBand.minimum}–${healthBand.maximum}%)`;
};

const colors = {
  primary: '#1B4D3E',
  primaryDark: '#0D2818',
  primaryLight: '#E8F5E9',
  secondary: '#FFFFFF',
  background: '#F2F4F0',
  text: '#1B4D3E',
  textLight: '#5A7A73',
  border: '#D4E5DD',
  accent: '#D4AF37',
  warning: '#F39C12',
  danger: '#E74C3C',
  success: '#27AE60',
  cardBg: '#FFFFFF',
};

export default function RecentActivitiesScreen({ navigation }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalActivities, setTotalActivities] = useState(0);
  const [filterSort, setFilterSort] = useState('newest'); // newest, oldest
  const [sortMenuVisible, setSortMenuVisible] = useState(false);
  const [activityFilter, setActivityFilter] = useState('all'); // all, BUNGA_ANALYSIS, LEAF_ANALYSIS, FORUM_POST, SAVED_LOCATION
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [exportMenuVisible, setExportMenuVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportNotes, setExportNotes] = useState('');
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;
  const lastFetchRef = useRef(null);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    const fetchUser = async () => {
      const userData = await getUser();
      setUser(userData);
    };
    fetchUser();
  }, []);

  useEffect(() => {
    fetchActivities();
  }, [filterSort]);

  useEffect(() => {
    setPage(1);
  }, [activityFilter]);

  const fetchActivities = async () => {
    // Prevent duplicate fetches
    const fetchKey = `${filterSort}`;
    if (lastFetchRef.current === fetchKey) {
      return;
    }
    lastFetchRef.current = fetchKey;

    try {
      setLoading(true);
      const token = await getToken();

      const firstResponse = await axios.get(
        `${BACKEND_URL}/api/v1/activities/all?page=1&limit=${ITEMS_PER_PAGE}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (firstResponse.data.success) {
        let allActivities = firstResponse.data.data.activities;
        const totalPagesFromApi = firstResponse.data.data.pagination.totalPages;

        if (totalPagesFromApi > 1) {
          for (let p = 2; p <= totalPagesFromApi; p += 1) {
            const pageResponse = await axios.get(
              `${BACKEND_URL}/api/v1/activities/all?page=${p}&limit=${ITEMS_PER_PAGE}`,
              {
                headers: { Authorization: `Bearer ${token}` }
              }
            );
            if (pageResponse.data.success) {
              allActivities = allActivities.concat(pageResponse.data.data.activities);
            }
          }
        }

        // Apply sorting
        if (filterSort === 'oldest') {
          allActivities = allActivities.slice().reverse();
        }

        setActivities(allActivities);
        setTotalActivities(allActivities.length);
        console.log(`Fetched ${allActivities.length} activities (All Pages)`);
      }
    } catch (error) {
      console.error('Error fetching activities:', error.message);
      Alert.alert('Error', 'Failed to load recent activities');
    } finally {
      setLoading(false);
    }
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

  const getActivityIcon = (type) => {
    switch (type) {
      case 'BUNGA_ANALYSIS':
        return { name: 'bunga', isImage: true, image: bungaLogo, color: colors.warning };
      case 'LEAF_ANALYSIS':
        return { name: 'leaf', icon: 'MaterialCommunityIcons', color: colors.success };
      case 'FORUM_POST':
        return { name: 'message-circle', icon: 'Feather', color: colors.primary };
      case 'SAVED_LOCATION':
        return { name: 'map-pin', icon: 'Feather', color: colors.danger };
      default:
        return { name: 'activity', icon: 'Feather', color: colors.textLight };
    }
  };

  const getActivityTitle = (activity) => {
    switch (activity.type) {
      case 'BUNGA_ANALYSIS': {
        if (isNewPeppercornClass(activity.results?.class)) {
          const variety = activity.results?.variant_class;
          const qualityGrade = getActivityQualityGrade(activity);
          return `Peppercorn Analysis • ${qualityGrade} • Class ${activity.results.class}${variety ? ` • ${variety}` : ''}`;
        }
        return `Peppercorn Analysis${activity.results?.class ? ` • ${activity.results.class}` : ''}: ${activity.results?.ripeness || 'Unknown'} (${activity.results?.market_grade || 'N/A'})`;
      }
      case 'LEAF_ANALYSIS':
        return `Leaf Disease: ${activity.results?.disease || 'Unknown'}`;
      case 'FORUM_POST':
        return `Forum Post in "${activity.threadId?.title || 'Unknown Thread'}"`;
      case 'SAVED_LOCATION':
        return `Saved Location: ${activity.farm.name}`;
      default:
        return 'Recent Activity';
    }
  };

  const getActivityDescription = (activity) => {
    switch (activity.type) {
      case 'BUNGA_ANALYSIS': {
        if (isNewPeppercornClass(activity.results?.class)) {
          const variety = activity.results?.variant_class || 'Variety not identified';
          const healthBand = getHealthBandLabel(activity.results.class);
          const qualityGrade = getActivityQualityGrade(activity);
          return `Class ${activity.results.class} • Quality: ${qualityGrade} (guide) • Health: ${healthBand} (guide) • ${variety} • Confidence: ${activity.results?.confidence || 0}%`;
        }
        return `${activity.results?.class ? `${activity.results.class} • ` : ''}${activity.results?.ripeness} • Health: ${activity.results?.health_class || 'N/A'} • Confidence: ${activity.results?.confidence || 0}%`;
      }
      case 'LEAF_ANALYSIS':
        return `${activity.results?.disease || 'Unknown'} • Confidence: ${activity.results?.confidence || 0}%`;
      case 'FORUM_POST':
        return `Posted in "${activity.threadId?.title || 'Unknown Thread'}"`;
      case 'SAVED_LOCATION':
        return `${activity.farm.address || 'Location saved'} • Lat: ${activity.farm.latitude?.toFixed(4)}, Lng: ${activity.farm.longitude?.toFixed(4)}`;
      default:
        return 'Activity recorded';
    }
  };

  const getActivityTypeChipLabel = (type) => {
    switch (type) {
      case 'BUNGA_ANALYSIS':
        return 'Peppercorn';
      case 'LEAF_ANALYSIS':
        return 'Leaf';
      case 'FORUM_POST':
        return 'Forum';
      case 'SAVED_LOCATION':
        return 'Location';
      default:
        return 'Activity';
    }
  };

  const getFilteredActivities = () => {
    if (activityFilter === 'all') {
      return activities;
    }
    return activities.filter(activity => activity.type === activityFilter);
  };

  const getActivityDetails = (activity) => {
    switch (activity.type) {
      case 'BUNGA_ANALYSIS': {
        if (isNewPeppercornClass(activity.results?.class)) {
          const variant = activity.results?.variant_class;
          const variantConfidence = activity.results?.variant_confidence;
          const healthBand = getHealthBandLabel(activity.results.class);
          const qualityGrade = getActivityQualityGrade(activity);
          return [
            { label: 'Detection Class', value: String(activity.results.class), icon: '🔎', metric: true },
            { label: 'Sorting grade (guide)', value: qualityGrade, icon: '⭐', metric: true },
            { label: 'Health rating (guide)', value: healthBand, icon: '💚', metric: true },
            {
              label: 'Variety',
              value: variant
                ? `${variant}${variantConfidence !== undefined && variantConfidence !== null ? ` (${variantConfidence}%)` : ''}`
                : 'Not identified',
              icon: '🌱',
              metric: true
            },
            { label: 'Confidence', value: `${activity.results?.confidence || 0}%`, icon: '🎯', percentage: activity.results?.confidence || 0 },
            { label: 'Scan Image', value: activity.image?.url ? 'View Image' : 'No Image', icon: '📸', isImage: true, imageUrl: activity.image?.url },
            { label: 'Processing Time', value: `${activity.processingTime || 0}ms`, icon: '⏱️', metric: true },
          ];
        }
        // Keep displaying legacy analyses with their original ripeness fields.
        const ripenessValue = typeof activity.results?.ripeness === 'object'
          ? activity.results?.ripeness?.grade || 'Unknown'
          : activity.results?.ripeness || 'Unknown';
        const ripenessPercent = typeof activity.results?.ripeness_percentage === 'number'
          ? activity.results?.ripeness_percentage
          : (activity.results?.ripeness?.percentage || 0);
        const healthPercent = typeof activity.results?.health_percentage === 'number'
          ? activity.results?.health_percentage
          : (activity.results?.health?.percentage || 0);
        const confidenceValue = typeof activity.results?.confidence === 'number'
          ? activity.results?.confidence
          : (activity.results?.ripeness?.confidence || 0);

        return [
          ...(activity.results?.class
            ? [{ label: 'Detection Class', value: String(activity.results.class), icon: '🔎', metric: true }]
            : []),
          { label: 'Ripeness', value: String(ripenessValue), iconImage: bungaLogo, metric: true },
          { label: 'Ripeness %', value: `${ripenessPercent}%`, icon: '📊', percentage: ripenessPercent },
          { label: 'Health Class', value: String(activity.results?.health_class || 'N/A'), icon: '💚', metric: true },
          { label: 'Health %', value: `${healthPercent}%`, icon: '📈', percentage: healthPercent },
          { label: 'Confidence', value: `${confidenceValue}%`, icon: '🎯', percentage: confidenceValue },
          { label: 'Market Grade', value: String(activity.results?.market_grade || 'Unknown'), icon: '⭐', metric: true },
          { label: 'Scan Image', value: activity.image?.url ? 'View Image' : 'No Image', icon: '📸', isImage: true, imageUrl: activity.image?.url },
          { label: 'Processing Time', value: `${activity.processingTime || 0}ms`, icon: '⏱️', metric: true },
        ];
      }
      case 'LEAF_ANALYSIS':
        return [
          { label: 'Disease', value: String(activity.results?.disease || 'Unknown'), icon: '🍃', metric: true },
          { label: 'Confidence', value: `${activity.results?.confidence || 0}%`, icon: '🎯', percentage: activity.results?.confidence || 0 },
          { label: 'Scan Image', value: activity.image?.url ? 'View Image' : 'No Image', icon: '📸', isImage: true, imageUrl: activity.image?.url },
          { label: 'Processing Time', value: `${activity.processingTime || 0}ms`, icon: '⏱️', metric: true },
        ];
      case 'FORUM_POST':
        return [
          { label: 'Thread', value: activity.threadId?.title || 'Unknown', icon: '💬', metric: true },
          { label: 'Content', value: activity.content.substring(0, 50) + (activity.content.length > 50 ? '...' : ''), icon: '📝' },
          { label: 'Category', value: activity.threadId?.category || 'General', icon: '🏷️' },
          { label: 'Replies', value: activity.threadId?.interactionCount || '0', icon: '💭' },
        ];
      case 'SAVED_LOCATION':
        return [
          { label: 'Location Name', value: activity.farm.name || 'N/A', icon: '🌾', metric: true },
          { label: 'Address', value: activity.farm.address || 'N/A', icon: '📍' },
          { label: 'Coordinates', value: `${activity.farm.latitude?.toFixed(4)}, ${activity.farm.longitude?.toFixed(4)}`, icon: '🗺️' },
        ];
      default:
        return [];
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const getExportFilterLabel = () => {
    if (activityFilter === 'all') return 'All Activities';
    if (activityFilter === 'BUNGA_ANALYSIS') return 'Peppercorn Analysis';
    if (activityFilter === 'LEAF_ANALYSIS') return 'Leaf Analysis';
    if (activityFilter === 'FORUM_POST') return 'Forum Posts';
    if (activityFilter === 'SAVED_LOCATION') return 'Saved Locations';
    return 'All Activities';
  };

  const getFilterBadgeLabel = () => {
    if (activityFilter === 'all') return 'All';
    if (activityFilter === 'BUNGA_ANALYSIS') return 'Peppercorn Analysis';
    if (activityFilter === 'LEAF_ANALYSIS') return 'Leaf Analysis';
    if (activityFilter === 'FORUM_POST') return 'Forum Posts';
    if (activityFilter === 'SAVED_LOCATION') return 'Saved Locations';
    return 'All';
  };

  const handleActivityPress = (activity) => {
    Alert.alert(
      'See Activity?',
      'Navigate to the details of this activity?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Proceed',
          style: 'default',
          onPress: () => {
            switch (activity.type) {
              case 'SAVED_LOCATION':
                navigation.navigate('Macromapping', {
                  locationId: activity._id,
                  latitude: activity.farm.latitude,
                  longitude: activity.farm.longitude,
                  locationName: activity.farm.name
                });
                break;
              case 'FORUM_POST':
                navigation.navigate('Forum', { threadId: activity.threadId?._id });
                break;
              case 'BUNGA_ANALYSIS':
                navigation.navigate('BungaRipeness', { analysisId: activity._id });
                break;
              case 'LEAF_ANALYSIS':
                navigation.navigate('LeafAnalysis', { analysisId: activity._id });
                break;
              default:
                break;
            }
          }
        }
      ]
    );
  };

  const handleDeleteActivity = (activity) => {
    const activityType = activity.type === 'BUNGA_ANALYSIS' ? 'peppercorn' : 'leaf';

    Alert.alert(
      'Delete Analysis?',
      `Are you sure you want to delete this ${activityType} analysis? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Remove from local state immediately for instant UI feedback
              setActivities(activities.filter(a => a._id !== activity._id));

              const token = await getToken();
              const endpoint = activity.type === 'BUNGA_ANALYSIS'
                ? `/api/v1/predict/bunga/${activity._id}`
                : `/api/v1/predict/leaf/${activity._id}`;

              const response = await axios.delete(
                `${BACKEND_URL}${endpoint}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );

              if (response.data.success) {
                console.log(`✅ ${activityType} analysis deleted`);
              }
            } catch (error) {
              console.error(`❌ Error deleting ${activityType} analysis:`, error.message);
              const errorMsg = error.response?.data?.error || 'Failed to delete analysis record';
              Alert.alert('Error', errorMsg);
              // Refetch if deletion failed to restore the item
              fetchActivities(page);
            }
          }
        }
      ]
    );
  };

  // ========== EXPORT HANDLERS ==========
  const handleExportPDF = async () => {
    setExporting(true);
    setExportMenuVisible(false);
    try {
      const filters = {
        sort: filterSort
      };
      if (activityFilter !== 'all') {
        filters.types = [activityFilter];
      }
      if (exportNotes.trim()) {
        filters.notes = exportNotes.trim();
      }

      console.log('📄 Exporting as PDF with filters:', filters);
      await exportAsPDF(filters);

      Alert.alert('✅ Success', 'PDF exported successfully! Check your downloads or share it.');
    } catch (error) {
      console.error('❌ PDF export error:', error);
      Alert.alert('Export Failed', 'Could not export as PDF. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportWord = async () => {
    setExporting(true);
    setExportMenuVisible(false);
    try {
      const filters = {
        sort: filterSort
      };
      if (activityFilter !== 'all') {
        filters.types = [activityFilter];
      }
      if (exportNotes.trim()) {
        filters.notes = exportNotes.trim();
      }

      console.log('📝 Exporting as Word with filters:', filters);
      await exportAsWord(filters);

      Alert.alert('✅ Success', 'Word document exported successfully! Check your downloads or share it.');
    } catch (error) {
      console.error('❌ Word export error:', error);
      Alert.alert('Export Failed', 'Could not export as Word. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const ActivityCard = ({ activity }) => {
    const iconData = getActivityIcon(activity.type);
    const Icon = iconData.icon === 'Feather' ? Feather : MaterialCommunityIcons;
    const details = getActivityDetails(activity);
    const [expanded, setExpanded] = useState(false);

    return (
      <AppTouchableOpacity
        style={[
          styles.activityCard,
          expanded && styles.activityCardExpanded
        ]}
        activeOpacity={0.9}
        onPress={() => setExpanded(!expanded)}
      >
        <AppView style={[styles.cardAccent, { backgroundColor: iconData.color }]} />

        {/* Header with icon and title */}
        <AppView style={styles.cardHeader}>
          <AppView style={[styles.iconContainer, { backgroundColor: iconData.color + '20' }]}>
            {iconData.isImage ? (
              <Image
                source={iconData.image}
                style={styles.activityImage}
                resizeMode="contain"
              />
            ) : (
              <Icon name={iconData.name} size={28} color={iconData.color} />
            )}
          </AppView>

          <AppView style={styles.titleSection}>
            <AppText style={styles.activityTitle} numberOfLines={2}>{getActivityTitle(activity)}</AppText>
            <AppText style={styles.activityTime}>
              {formatDate(activity.createdAt || activity.savedAt)}
            </AppText>
          </AppView>

          <AppView style={styles.headerRight}>
            <AppView style={styles.activityBadge}>
              <AppText style={styles.activityType}>
                {getActivityTypeChipLabel(activity.type)}
              </AppText>
            </AppView>
            <MaterialCommunityIcons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={iconData.color}
              style={styles.expandIcon}
            />
          </AppView>
        </AppView>

        {/* Description line */}
        <AppView style={styles.descriptionSection}>
          <AppText style={styles.activityDesc}>{getActivityDescription(activity)}</AppText>
        </AppView>

        {/* Details grid - shown when expanded */}
        {expanded && details.length > 0 && (
          <AppView style={styles.expandedDetails}>
            <AppView style={styles.detailsDivider} />
            <AppView style={styles.detailsGrid}>
              {details.map((detail, idx) => (
                <AppView key={idx}>
                  {detail.isImage && detail.imageUrl ? (
                    <AppView style={styles.detailItem}>
                      {detail.iconImage ? (
                        <Image source={detail.iconImage} style={styles.detailIconImage} resizeMode="contain" />
                      ) : (
                        <AppText style={styles.detailIcon}>{detail.icon}</AppText>
                      )}
                      <AppView style={styles.detailContent}>
                        <AppText style={styles.detailLabel}>{detail.label}</AppText>
                        <Image
                          source={{ uri: detail.imageUrl }}
                          style={{ width: '100%', height: 150, borderRadius: 8, marginTop: 8 }}
                          resizeMode="cover"
                        />
                      </AppView>
                    </AppView>
                  ) : (
                    <AppTouchableOpacity
                      style={styles.detailItem}
                      activeOpacity={0.7}
                    >
                      <AppText style={styles.detailIcon}>{detail.icon}</AppText>
                      <AppView style={styles.detailContent}>
                        <AppText style={styles.detailLabel}>{detail.label}</AppText>
                        {detail.percentage !== undefined ? (
                          <AppView style={styles.progressBarContainer}>
                            <AppView style={[styles.progressBar, { width: `${Math.min(detail.percentage, 100)}%` }]} />
                          </AppView>
                        ) : null}
                        <AppText style={styles.detailValue}>{detail.value}</AppText>
                      </AppView>
                    </AppTouchableOpacity>
                  )}
                </AppView>
              ))}
            </AppView>

            {/* Action Buttons */}
            <AppView style={styles.actionsContainer}>
              {(activity.type === 'BUNGA_ANALYSIS' || activity.type === 'LEAF_ANALYSIS') && (
                <AppTouchableOpacity
                  style={[styles.actionButton, { flex: 1, backgroundColor: colors.danger }]}
                  activeOpacity={0.8}
                  onPress={() => handleDeleteActivity(activity)}
                >
                  <MaterialCommunityIcons name="trash-can" size={18} color="#FFFFFF" />
                  <AppText style={styles.actionButtonText}>Delete</AppText>
                </AppTouchableOpacity>
              )}
            </AppView>
          </AppView>
        )}
      </AppTouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <AppView style={styles.emptyContainer}>
      <Feather name="inbox" size={64} color={colors.border} />
      <AppText style={styles.emptyTitle}>No Activities Yet</AppText>
      <AppText style={styles.emptyDesc}>
        Your recent activities will appear here. Start by analyzing leaves or saving locations!
      </AppText>
    </AppView>
  );

  const filteredActivities = getFilteredActivities();
  const totalPages = Math.max(1, Math.ceil(filteredActivities.length / ITEMS_PER_PAGE));
  const pagedActivities = filteredActivities.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );
  const pageCounts = {
    bunga: activities.filter((item) => item.type === 'BUNGA_ANALYSIS').length,
    leaf: activities.filter((item) => item.type === 'LEAF_ANALYSIS').length,
    other: activities.filter((item) => item.type === 'FORUM_POST' || item.type === 'SAVED_LOCATION').length,
  };

  return (
    <AppSafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <AppStatusBar barStyle="dark-content" backgroundColor={colors.primary} />
      <AppView pointerEvents="none" style={styles.backgroundDecor}>
        <AppView style={styles.decorCircleA} />
        <AppView style={styles.decorCircleB} />
      </AppView>

      <MobileHeader
        navigation={navigation}
        drawerOpen={drawerOpen}
        openDrawer={openDrawer}
        closeDrawer={closeDrawer}
        drawerSlideAnim={drawerSlideAnim}
        user={user}
        onLogout={handleLogout}
      />

      <ScrollView contentContainerStyle={styles.screenScroll} showsVerticalScrollIndicator={false}>
      {/* Hero Section */}
      <AppView style={styles.headerSection}>
        <LinearGradient
          colors={['#0E3224', '#1B4D3E', '#2C6A55']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <AppView style={styles.heroGlowTop} />
          <AppView style={styles.heroGlowBottom} />

          <AppText style={styles.pageEyebrow}>PiperSmart Feed</AppText>
          <AppText style={styles.pageTitle}>Recent Activities</AppText>
          <AppText style={styles.pageSubtitle}>
            {totalActivities} activities | page {page} of {totalPages}
          </AppText>

          <AppView style={styles.heroStatsRow}>
            <AppView style={styles.heroStatCard}>
              <AppText style={styles.heroStatValue}>{filteredActivities.length}</AppText>
              <AppText style={styles.heroStatLabel}>Visible</AppText>
            </AppView>
            <AppView style={styles.heroStatCard}>
              <AppText style={styles.heroStatValue}>{pageCounts.bunga + pageCounts.leaf}</AppText>
              <AppText style={styles.heroStatLabel}>Scans</AppText>
            </AppView>
            <AppView style={styles.heroStatCard}>
              <AppText style={styles.heroStatValue}>{pageCounts.other}</AppText>
              <AppText style={styles.heroStatLabel}>Community</AppText>
            </AppView>
          </AppView>
        </LinearGradient>

        <AppView style={styles.controlsRow}>
          <AppTouchableOpacity
            style={[styles.sortButton, sortMenuVisible && styles.sortButtonActive]}
            onPress={() => {
              setExportMenuVisible(false);
              setSortMenuVisible(!sortMenuVisible);
            }}
          >
            <MaterialCommunityIcons name="sort" size={18} color={sortMenuVisible ? '#FFFFFF' : colors.primary} />
            <AppText style={[styles.sortButtonText, sortMenuVisible && styles.sortButtonTextActive]}>{filterSort}</AppText>
          </AppTouchableOpacity>

          <AppTouchableOpacity
            style={[
              styles.exportButton,
              exportMenuVisible && styles.exportButtonActive,
              exporting && { opacity: 0.65 }
            ]}
            onPress={() => {
              setSortMenuVisible(false);
              setExportMenuVisible(!exportMenuVisible);
            }}
            disabled={exporting}
          >
            <MaterialCommunityIcons name="download" size={18} color="#FFFFFF" />
            {exporting ? (
              <ActivityIndicator size="small" color="#FFFFFF" style={{ marginLeft: 6 }} />
            ) : (
              <AppText style={styles.exportButtonText}>Export</AppText>
            )}
          </AppTouchableOpacity>
        </AppView>
      </AppView>
      {/* Sort Menu */}
      {sortMenuVisible && (
        <AppView style={styles.sortMenu}>
          <AppTouchableOpacity
            style={[styles.sortOption, filterSort === 'newest' && styles.sortOptionActive]}
            onPress={() => {
              setFilterSort('newest');
              setPage(1);
              setSortMenuVisible(false);
            }}
          >
            <AppText style={[styles.sortOptionText, filterSort === 'newest' && styles.sortOptionTextActive]}>
              Newest First
            </AppText>
          </AppTouchableOpacity>
          <AppTouchableOpacity
            style={[styles.sortOption, filterSort === 'oldest' && styles.sortOptionActive]}
            onPress={() => {
              setFilterSort('oldest');
              setPage(1);
              setSortMenuVisible(false);
            }}
          >
            <AppText style={[styles.sortOptionText, filterSort === 'oldest' && styles.sortOptionTextActive]}>
              Oldest First
            </AppText>
          </AppTouchableOpacity>
        </AppView>
      )}

      {/* Export Menu */}
      {exportMenuVisible && (
        <AppView style={styles.exportMenu}>
          <AppView style={styles.exportHeader}>
            <AppText style={styles.exportTitle}>Export Report</AppText>
            <AppTouchableOpacity onPress={() => setExportMenuVisible(false)}>
              <MaterialCommunityIcons name="close" size={20} color={colors.textLight} />
            </AppTouchableOpacity>
          </AppView>

          <AppText style={styles.exportSubtitle}>Current filters for this export</AppText>
          <AppView style={styles.exportChipRow}>
            <AppView style={styles.exportChip}>
              <MaterialCommunityIcons name="filter-variant" size={14} color={colors.primary} />
              <AppText style={styles.exportChipText}>{getExportFilterLabel()}</AppText>
            </AppView>
            <AppView style={styles.exportChip}>
              <MaterialCommunityIcons name="sort" size={14} color={colors.primary} />
              <AppText style={styles.exportChipText}>
                {filterSort === 'newest' ? 'Newest First' : 'Oldest First'}
              </AppText>
            </AppView>
          </AppView>

          <AppText style={styles.exportLabel}>Notes (optional)</AppText>
          <AppTextInput
            value={exportNotes}
            onChangeText={setExportNotes}
            placeholder="Example: Weekly report for team review"
            placeholderTextColor={colors.textLight}
            multiline
            numberOfLines={3}
            maxLength={1000}
            style={styles.exportNotesInput}
            textAlignVertical="top"
          />
          <AppText style={styles.exportCounter}>{exportNotes.length}/1000</AppText>

          <AppView style={styles.exportActionRow}>
            <AppTouchableOpacity
              style={[styles.exportActionBtn, exporting && { opacity: 0.6 }]}
              onPress={handleExportPDF}
              disabled={exporting}
            >
              <MaterialCommunityIcons name="file-pdf-box" size={18} color="#FFFFFF" />
              <AppText style={styles.exportActionBtnText}>{exporting ? 'Exporting...' : 'PDF'}</AppText>
            </AppTouchableOpacity>

            <AppTouchableOpacity
              style={[
                styles.exportActionBtn,
                styles.exportActionBtnSecondary,
                exporting && { opacity: 0.6 }
              ]}
              onPress={handleExportWord}
              disabled={exporting}
            >
              <MaterialCommunityIcons name="file-word-box" size={18} color="#FFFFFF" />
              <AppText style={styles.exportActionBtnText}>{exporting ? 'Exporting...' : 'Word'}</AppText>
            </AppTouchableOpacity>
          </AppView>
        </AppView>
      )}

      {/* Filter Toggle Button */}
      <AppView style={styles.filterHeaderContainer}>
        <AppView style={styles.activeFilterMeta}>
          <AppView style={styles.activeFilterChip}>
            <MaterialCommunityIcons name="filter-variant" size={14} color={colors.primary} />
            <AppText style={styles.activeFilterChipText}>{getExportFilterLabel()}</AppText>
          </AppView>
          <AppView style={styles.activeFilterChip}>
            <MaterialCommunityIcons name="sort" size={14} color={colors.primary} />
            <AppText style={styles.activeFilterChipText}>
              {filterSort === 'newest' ? 'Newest First' : 'Oldest First'}
            </AppText>
          </AppView>
        </AppView>

        <AppTouchableOpacity
          style={styles.filterToggleButton}
          onPress={() => setFilterExpanded(!filterExpanded)}
        >
          <MaterialCommunityIcons
            name={filterExpanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.primary}
          />
          <AppText style={styles.filterToggleText}>
            Filters
          </AppText>
          <AppView style={styles.filterBadge}>
            <AppText style={styles.filterBadgeText}>
              {getFilterBadgeLabel()}
            </AppText>
          </AppView>
        </AppTouchableOpacity>
      </AppView>

      {/* Filter Buttons - Vertical Toggle Layout */}
      {filterExpanded && (
        <AppView style={styles.filterPanelExpanded}>
          <AppTouchableOpacity
            style={[
              styles.filterToggle,
              activityFilter === 'all' && styles.filterToggleActive
            ]}
            onPress={() => {
              setActivityFilter('all');
              setPage(1);
              setFilterExpanded(false);
            }}
          >
            <AppView style={[styles.filterToggleCircle, activityFilter === 'all' && styles.filterToggleCircleActive]}>
              {activityFilter === 'all' && <AppView style={styles.filterToggleDot} />}
            </AppView>
            <AppText style={[
              styles.filterToggleLabel,
              activityFilter === 'all' && styles.filterToggleLabelActive
            ]}>
              Show All Activities
            </AppText>
          </AppTouchableOpacity>

          <AppView style={styles.filterDivider} />

          <AppTouchableOpacity
            style={[
              styles.filterToggle,
              activityFilter === 'BUNGA_ANALYSIS' && styles.filterToggleActive
            ]}
            onPress={() => {
              setActivityFilter('BUNGA_ANALYSIS');
              setPage(1);
              setFilterExpanded(false);
            }}
          >
            <AppView style={[styles.filterToggleCircle, activityFilter === 'BUNGA_ANALYSIS' && styles.filterToggleCircleActive]}>
              {activityFilter === 'BUNGA_ANALYSIS' && <AppView style={styles.filterToggleDot} />}
            </AppView>
            <AppView style={styles.filterToggleLabelRow}>
              <Image source={bungaLogo} style={styles.filterToggleLogo} resizeMode="contain" />
              <AppText style={[
                styles.filterToggleLabel,
                activityFilter === 'BUNGA_ANALYSIS' && styles.filterToggleLabelActive
              ]}>
                Peppercorn Analysis
              </AppText>
            </AppView>
          </AppTouchableOpacity>

          <AppView style={styles.filterDivider} />

          <AppTouchableOpacity
            style={[
              styles.filterToggle,
              activityFilter === 'LEAF_ANALYSIS' && styles.filterToggleActive
            ]}
            onPress={() => {
              setActivityFilter('LEAF_ANALYSIS');
              setPage(1);
              setFilterExpanded(false);
            }}
          >
            <AppView style={[styles.filterToggleCircle, activityFilter === 'LEAF_ANALYSIS' && styles.filterToggleCircleActive]}>
              {activityFilter === 'LEAF_ANALYSIS' && <AppView style={styles.filterToggleDot} />}
            </AppView>
            <AppText style={[
              styles.filterToggleLabel,
              activityFilter === 'LEAF_ANALYSIS' && styles.filterToggleLabelActive
            ]}>
              🍃 Leaf Disease
            </AppText>
          </AppTouchableOpacity>

          <AppView style={styles.filterDivider} />

          <AppTouchableOpacity
            style={[
              styles.filterToggle,
              activityFilter === 'FORUM_POST' && styles.filterToggleActive
            ]}
            onPress={() => {
              setActivityFilter('FORUM_POST');
              setPage(1);
              setFilterExpanded(false);
            }}
          >
            <AppView style={[styles.filterToggleCircle, activityFilter === 'FORUM_POST' && styles.filterToggleCircleActive]}>
              {activityFilter === 'FORUM_POST' && <AppView style={styles.filterToggleDot} />}
            </AppView>
            <AppText style={[
              styles.filterToggleLabel,
              activityFilter === 'FORUM_POST' && styles.filterToggleLabelActive
            ]}>
              💬 Forum Posts
            </AppText>
          </AppTouchableOpacity>

          <AppView style={styles.filterDivider} />

          <AppTouchableOpacity
            style={[
              styles.filterToggle,
              activityFilter === 'SAVED_LOCATION' && styles.filterToggleActive
            ]}
            onPress={() => {
              setActivityFilter('SAVED_LOCATION');
              setPage(1);
              setFilterExpanded(false);
            }}
          >
            <AppView style={[styles.filterToggleCircle, activityFilter === 'SAVED_LOCATION' && styles.filterToggleCircleActive]}>
              {activityFilter === 'SAVED_LOCATION' && <AppView style={styles.filterToggleDot} />}
            </AppView>
            <AppText style={[
              styles.filterToggleLabel,
              activityFilter === 'SAVED_LOCATION' && styles.filterToggleLabelActive
            ]}>
              📍 Saved Locations
            </AppText>
          </AppTouchableOpacity>
        </AppView>
      )}

      {/* Activities List */}
      <AppView style={styles.scrollContent}>
        {loading && page === 1 ? (
          <AppView style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <AppText style={styles.loaderText}>Loading activities...</AppText>
          </AppView>
        ) : filteredActivities.length > 0 ? (
          <>
            {pagedActivities.map((activity, index) => (
              <ActivityCard key={index} activity={activity} />
            ))}

            {/* Pagination Controls */}
            <AppView style={styles.paginationContainer}>
              <AppTouchableOpacity
                style={[styles.paginationButton, page === 1 && styles.paginationButtonDisabled]}
                onPress={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                <Feather name="chevron-left" size={20} color={page === 1 ? colors.border : colors.primary} />
                <AppText style={[styles.paginationButtonText, page === 1 && styles.paginationButtonTextDisabled]}>
                  Previous
                </AppText>
              </AppTouchableOpacity>

              <AppView style={styles.pageIndicator}>
                <AppText style={styles.pageIndicatorText}>{page} / {totalPages}</AppText>
              </AppView>

              <AppTouchableOpacity
                style={[styles.paginationButton, page === totalPages && styles.paginationButtonDisabled]}
                onPress={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                <AppText style={[styles.paginationButtonText, page === totalPages && styles.paginationButtonTextDisabled]}>
                  Next
                </AppText>
                <Feather name="chevron-right" size={20} color={page === totalPages ? colors.border : colors.primary} />
              </AppTouchableOpacity>
            </AppView>
          </>
        ) : (
          renderEmptyState()
        )}
      </AppView>
      </ScrollView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  backgroundDecor: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
    overflow: 'hidden',
  },
  decorCircleA: {
    position: 'absolute',
    top: -80,
    left: -90,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(27, 77, 62, 0.08)',
  },
  decorCircleB: {
    position: 'absolute',
    top: -40,
    right: -70,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(39, 174, 96, 0.10)',
  },
  headerSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: colors.background,
  },
  heroCard: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  heroGlowTop: {
    position: 'absolute',
    top: -20,
    right: -10,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  heroGlowBottom: {
    position: 'absolute',
    bottom: -35,
    left: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  pageEyebrow: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 6,
  },
  pageTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  pageSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  heroStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  heroStatCard: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
  },
  heroStatValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroStatLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 3,
    textTransform: 'uppercase',
  },
  controlsRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 10,
  },
  sortButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  sortButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  sortButtonText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  sortButtonTextActive: {
    color: '#FFFFFF',
  },
  exportButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.success,
    borderWidth: 1,
    borderColor: colors.success,
    gap: 6,
  },
  exportButtonActive: {
    backgroundColor: '#208A49',
    borderColor: '#208A49',
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sortMenu: {
    position: 'absolute',
    top: 250,
    right: 16,
    backgroundColor: colors.cardBg,
    borderRadius: 12,
    minWidth: 170,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 200,
  },
  exportMenu: {
    position: 'absolute',
    top: 250,
    right: 16,
    left: 16,
    backgroundColor: colors.cardBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 220,
  },
  exportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  exportTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  exportSubtitle: {
    fontSize: 12,
    color: colors.textLight,
    marginBottom: 12,
  },
  exportChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  exportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECF8F2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D5EBDD',
  },
  exportChipText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
  },
  exportLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 6,
  },
  exportNotesInput: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 13,
    backgroundColor: '#F7FCF9',
  },
  exportCounter: {
    textAlign: 'right',
    fontSize: 11,
    color: colors.textLight,
    marginTop: 6,
  },
  exportActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  exportActionBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    backgroundColor: '#D9534F',
    paddingVertical: 11,
  },
  exportActionBtnSecondary: {
    backgroundColor: '#2B579A',
  },
  exportActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sortOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sortOptionActive: {
    backgroundColor: colors.primaryLight,
  },
  sortOptionText: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '500',
  },
  sortOptionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 20,
  },
  screenScroll: {
    paddingBottom: 24,
  },
  activityCard: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#183E32',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 3,
  },
  cardAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  activityCardExpanded: {
    borderColor: colors.primary,
    shadowOpacity: 0.16,
    elevation: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E8F1EC',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  expandIcon: {
    marginLeft: 4,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityImage: {
    width: 32,
    height: 32,
  },
  titleSection: {
    flex: 1,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 4,
    lineHeight: 20,
  },
  activityDesc: {
    fontSize: 13,
    color: '#4D6A62',
    lineHeight: 18,
    paddingHorizontal: 4,
  },
  descriptionSection: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  activityTime: {
    fontSize: 11,
    color: colors.textLight,
    fontWeight: '500',
  },
  activityBadge: {
    backgroundColor: '#EAF4EF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    minWidth: 64,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D3E8DC',
  },
  activityType: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  expandedDetails: {
    marginTop: 8,
  },
  detailsDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 12,
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  actionButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.primary,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  detailsGrid: {
    backgroundColor: '#F4FBF7',
    borderRadius: 12,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#DDEEE5',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 2,
  },
  detailIcon: {
    fontSize: 20,
    marginTop: 2,
    minWidth: 24,
  },
  detailIconImage: {
    width: 22,
    height: 22,
    marginTop: 2,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10,
    color: colors.textLight,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '800',
    lineHeight: 18,
  },
  progressBarContainer: {
    height: 7,
    backgroundColor: colors.border,
    borderRadius: 3.5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.success,
    borderRadius: 3.5,
  },
  loaderContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loaderText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textLight,
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.textLight,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  paginationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    gap: 6,
    backgroundColor: '#FFFFFF',
  },
  paginationButtonDisabled: {
    borderColor: colors.border,
    opacity: 0.5,
  },
  paginationButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  paginationButtonTextDisabled: {
    color: colors.border,
  },
  pageIndicator: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#EAF4EF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D4E5DD',
  },
  pageIndicatorText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  filterButtonsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  filterHeaderContainer: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    backgroundColor: colors.background,
  },
  activeFilterMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  activeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#ECF8F2',
    borderWidth: 1,
    borderColor: '#D7EBDD',
  },
  activeFilterChipText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
  },
  filterToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: colors.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  filterToggleText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
    flex: 1,
  },
  filterBadge: {
    backgroundColor: '#EAF4EF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D4E5DD',
  },
  filterBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  filterPanelExpanded: {
    backgroundColor: colors.cardBg,
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    marginBottom: 8,
  },
  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  filterToggleActive: {
    backgroundColor: colors.primaryLight,
  },
  filterToggleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterToggleCircleActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  filterToggleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  filterToggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
  },
  filterToggleLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  filterToggleLogo: {
    width: 18,
    height: 18,
  },
  filterToggleLabelActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  filterDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: 16,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
});



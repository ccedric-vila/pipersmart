import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  StatusBar,
  Image,
  Animated,
  AppState,
  Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { getToken } from '../../utils/helpers';
import RealtimeLeafAnalyzer from './RealtimeLeafAnalyzer';
import { useFocusEffect } from '@react-navigation/native';
import useDiseaseAnalysis from '../../../hooks/useDiseaseAnalysis';
import { flushQueuedAnalyses, validateAnalysisImage } from '../../../utils/diseaseAnalysisService';
import { useAppPreferences } from '../../../context/AppPreferencesContext';

export default function LeafAnalysisScreen({ navigation, route }) {
  const [analysisMode, setAnalysisMode] = useState('standard'); // 'standard' or 'realtime'
  const [image, setImage] = useState(null);
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [historyWarning, setHistoryWarning] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [user, setUser] = useState(null);
  const drawerSlideAnim = useRef(new Animated.Value(-280)).current;
  const cameraRef = useRef(null);
  const [permission, requestPermission] = useCameraPermissions();
  const mediaBusyRef = useRef(false);
  const { analyze, cancel: cancelAnalysis } = useDiseaseAnalysis('leaf', navigation);
  const { language, setLanguage } = useAppPreferences();
  const isTagalog = language === 'tagalog';

  useEffect(() => {
    flushQueuedAnalyses();
  }, []);

  useEffect(() => () => cancelAnalysis(), [cancelAnalysis]);

  const colors = {
    primary: '#0E3B2E',
    primaryDark: '#0A2C23',
    primaryLight: '#2BB673',
    secondary: '#FFFFFF',
    background: '#F3F7F4',
    text: '#0E3B2E',
    textLight: '#5A6B63',
    border: '#DDE7E1',
    accent: '#C9A227',
    accentSoft: '#F4E9C6',
    warning: '#F2A93B',
    danger: '#E2554D',
    success: '#2BB673',
  };
  useEffect(() => {
    const pendingImage = route?.params?.pendingImage;
    if (pendingImage?.uri) {
      setImageUri(pendingImage.uri);
      setImage(pendingImage);
      setError(null);
      setResult(null);
      navigation.setParams({ pendingImage: null });
    }
  }, [route?.params?.pendingImage, navigation]);

  const restorePendingImage = useCallback(async () => {
    try {
      const pending = await ImagePicker.getPendingResultAsync();
      if (!pending || pending.canceled) return;

      const asset = pending.assets?.[0];
      if (asset?.uri) {
        setImageUri(asset.uri);
        setImage(asset);
        setError(null);
        setResult(null);
      }
    } catch (err) {
      setError('Failed to restore the selected image.');
    }
  }, []);

  useEffect(() => {
    restorePendingImage();
  }, [restorePendingImage]);

  useFocusEffect(
    useCallback(() => {
      restorePendingImage();
    }, [restorePendingImage])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        restorePendingImage();
      }
    });
    return () => subscription.remove();
  }, [restorePendingImage]);

  // Disease recommendations
  const diseaseRecommendations = {
    'Healthy': {
      iconName: 'check-circle',
      title: 'Plant is Healthy',
      description: 'Your pepper plant shows no signs of disease.',
      actions: ['Continue regular watering', 'Monitor weekly', 'Maintain proper spacing'],
      color: colors.success
    },
    'Footrot': {
      iconName: 'alert-circle',
      title: 'Footrot Disease Detected',
      description: 'This is a fungal disease affecting the base of the plant.',
      actions: ['Remove infected plant parts', 'Improve soil drainage', 'Apply fungicide treatment', 'Avoid waterlogging'],
      color: colors.danger
    },
    'Pollu_Disease': {
      iconName: 'alert',
      title: 'Pollu Disease Detected',
      description: 'Viral infection causing leaf curling and discoloration.',
      actions: ['Isolate affected plant', 'Remove diseased leaves', 'Control aphid vectors', 'Use insecticide if needed'],
      color: colors.warning
    },
    'Slow_Decline': {
      iconName: 'chart-line',
      title: 'Slow Decline Detected',
      description: 'Progressive weakening of plant vigor.',
      actions: ['Check soil moisture', 'Test soil pH and nutrients', 'Improve fertilization', 'Ensure proper drainage'],
      color: colors.warning
    },
    'Leaf_Blight': {
      iconName: 'leaf',
      title: 'Leaf Blight Detected',
      description: 'Fungal infection causing leaf spots and browning.',
      actions: ['Remove affected leaves', 'Improve air circulation', 'Reduce leaf wetness', 'Apply copper fungicide'],
      color: colors.danger
    },
    'Yellow_Mottle_Virus': {
      iconName: 'virus',
      title: 'Yellow Mottle Virus Detected',
      description: 'Viral infection causing yellow patterns on leaves.',
      actions: ['Remove infected plant if severe', 'Control insect vectors', 'Sanitize tools', 'Avoid spreading to other plants'],
      color: colors.danger
    }
  };

  const leafAdvisoryGuide = {
    Healthy: {
      status: 'Plant is Vigorous',
      description: 'Leaves are vibrant green with optimal chlorophyll levels and no visible pathogen interference.',
      commonSymptoms: 'Glossy leaf surface; uniform green color; smooth margins with no lesions, curling, or distortion.',
      prevention: 'Maintain balanced NPK levels; apply Neem oil (prophylactic) monthly to repel sap-sucking vectors from the foliage.',
      treatment: 'No chemical treatment required.',
      primaryAdvice: 'Focus on leaf-absorbed biostimulants like seaweed extract to boost immunity for the upcoming flowering season.',
      advancedProTips: [
        'Precision Feeding: Every 6 months, conduct a soil pH test (Target: 5.5-6.5). If pH is off, the leaves cannot absorb the NPK nutrients you provide.',
        'Micro-Nutrient Boost: Apply a foliar spray of Zinc and Magnesium during spike initiation to ensure maximum berry setting and leaf health.',
      ],
    },
    Footrot: {
      status: 'CRITICAL: Immediate Action Required',
      description: 'A lethal fungal infection (Phytophthora) detected by rapid leaf degradation and vascular blockage.',
      commonSymptoms: 'Water-soaked dark lesions on the leaf surface; rapid yellowing; total leaf drop (defoliation) within days.',
      prevention: 'Ensure raised-bed planting for drainage; apply Trichoderma-enriched manure to the soil before the monsoon.',
      treatment: 'Drench the soil and spray the foliage with 1% Bordeaux mixture or Metalaxyl-Mancozeb (0.2%).',
      primaryAdvice: 'Check the vine base for blackening; if the collar is rotten, the vine may need to be removed to save neighbors.',
      advancedProTips: [
        'Containment Trenching: Dig a 30cm deep isolation trench around the infected vine to cut off root-to-root spread of fungi.',
        'The 3-Step Drench: Treat the infected vine AND the immediate 8 healthy neighbor vines; the fungus spreads underground before leaves show wilt.',
      ],
    },
    Pollu_Disease: {
      status: 'WARNING: Crop Quality Risk',
      description: 'A fungal pathogen detected via foliar spots that eventually migrates to fruit spikes, causing "hollow berries."',
      commonSymptoms: 'Circular brown spots with distinct yellow halos on the leaves; necrotic (dead) patches on leaf margins.',
      prevention: 'Prune for better aeration; regulate shade to ensure at least 50% sunlight reaches the leaf canopy.',
      treatment: 'Apply Copper Oxychloride (0.2%) or Carbendazim (0.1%) sprays twice during the monsoon cycle.',
      primaryAdvice: 'Remove all fallen leaves and spikes from the basin, as they act as a reservoir for spores that re-infect the plant.',
      advancedProTips: [
        'Shade Regulation: Use a lux meter to ensure light intensity is between 2,000-3,000 foot-candles. Over-shading breeds this leaf-eating fungus.',
        'Spike Protection: Prioritize spraying the fruit spikes specifically to prevent "hollow berries," which can reduce harvest weight by 40%.',
      ],
    },
    Leaf_Blight: {
      status: 'ATTENTION: Localized Infection',
      description: 'A localized infection spread through leaf-to-leaf contact, usually triggered by rain splashes and high humidity.',
      commonSymptoms: 'Large, papery brown patches that look "burnt"; visible fungal threads (mycelium) often found on the leaf underside.',
      prevention: 'Avoid overhead irrigation; keep the area around the vine free of weeds that trap moisture near lower leaves.',
      treatment: 'Use a foliar spray of Mancozeb (0.2%) or Propiconazole; ensure total coverage of the leaf underside.',
      primaryAdvice: 'Sanitize pruning shears with alcohol after use to prevent spreading the blight from infected leaves to healthy ones.',
      advancedProTips: [
        'Mulch Management: Replace damp mulch with fresh, dry organic matter. Old mulch acts as a springboard for fungal spores to splash onto lower leaves.',
        'Morning Watering: Irrigate before 9:00 AM. This allows the sun to dry the leaves quickly; wet leaves at night are the #1 cause of blight outbreaks.',
      ],
    },
    Yellow_Mottle_Virus: {
      status: 'ALERT: Viral Contamination',
      description: 'A systemic virus spread by insects. The leaves act as the primary visual indicator of the plant\'s internal viral load.',
      commonSymptoms: 'Distinct yellow mosaic patterns on the leaf; leaf curling/puckering; brittle, narrow, and distorted leaf growth.',
      prevention: 'Use only certified disease-free cuttings; strictly control mealybugs on the foliage using Imidacloprid.',
      treatment: 'No chemical cure. Infected vines must be uprooted and burnt to stop the spread.',
      primaryAdvice: 'Do not take any cuttings from this vine; the virus will inhabit any new plants created from this infected foliage.',
      advancedProTips: [
        'Vector Scouting: Inspect leaf undersides and node joints for white, cottony masses (Mealybugs). Killing the bugs stops the virus from moving.',
        'Tool Sterilization: If you prune an infected vine, you must flame-sterilize or soak tools in 10% bleach for 5 minutes before touching a healthy vine.',
      ],
    },
    Slow_Decline: {
      status: 'MANAGEMENT REQUIRED: Long-term Stress',
      description: 'A root-based complex where leaf yellowing and size reduction signal that the root system is failing.',
      commonSymptoms: 'Gradual paling/yellowing of the entire canopy; reduced leaf size over time; "die-back" of terminal twigs.',
      prevention: 'Apply Neem cake (1-2 kg) to the base annually; avoid moving soil from "declined" leaf zones to healthy zones.',
      treatment: 'Drench roots with bio-nematicides (Paecilomyces) or apply Phorate (10g) per vine if the decline is severe.',
      primaryAdvice: 'This is a root issue; if the leaves are showing these symptoms, the roots are already 50% compromised. Act on the soil immediately.',
      advancedProTips: [
        'Root Health Check: Dig up a small feeder root. If you see tiny knots or galls (bead-like), you have a nematode infestation destroying the leaf-feeding system.',
        'Potash Recovery: Increase Potassium (K) application by 20%. Potash helps the leaves "pump" water more effectively, compensating for nematode root damage.',
      ],
    },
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

  const pickImageFromGallery = async () => {
    if (mediaBusyRef.current || analyzing || cameraOpen) return;
    mediaBusyRef.current = true;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        const asset = result.assets[0];
        const validationError = validateAnalysisImage(asset);
        if (validationError) {
          setError(validationError);
          return;
        }
        setImageUri(asset.uri);
        setImage(asset);
        setError(null);
        setResult(null);
        setHistoryWarning(null);
        setCameraOpen(false);
      }
    } catch (err) {
      setError('Failed to pick image from gallery');
    } finally {
      mediaBusyRef.current = false;
    }
  };

  const openCamera = async () => {
    if (mediaBusyRef.current || analyzing) return;
    mediaBusyRef.current = true;
    try {
      if (permission?.granted) {
        setCameraOpen(true);
        return;
      }

      const result = await requestPermission();
      if (result?.granted) {
        setCameraOpen(true);
      } else {
        setError('Camera permission denied. Enable it in Settings.');
      }
    } catch (err) {
      setError('Failed to request camera permission');
    } finally {
      mediaBusyRef.current = false;
    }
  };

  const closeCamera = () => {
    setCameraOpen(false);
  };

  const capturePhoto = async () => {
    if (mediaBusyRef.current || analyzing) return;
    mediaBusyRef.current = true;
    try {
      if (!cameraRef.current) {
        return;
      }

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });

      if (!photo?.uri) return;

      const asset = {
        uri: photo.uri,
        type: 'image/jpeg',
        name: `leaf_${Date.now()}.jpg`,
        width: photo.width,
        height: photo.height,
      };

      const validationError = validateAnalysisImage(asset);
      if (validationError) {
        setError(validationError);
        return;
      }
      setImageUri(asset.uri);
      setImage(asset);
      setError(null);
      setResult(null);
      setHistoryWarning(null);
      setCameraOpen(false);
    } catch (err) {
      setError('Failed to capture image');
    } finally {
      mediaBusyRef.current = false;
    }
  };
  const handleAnalyze = async () => {
    if (analyzing) return;
    if (!image || !imageUri) {
      setError('Please select an image first');
      return;
    }

    setAnalyzing(true);
    setError(null);
    setResult(null);
    setHistoryWarning(null);

    try {
      const responseData = await analyze(image);
      if (responseData && (responseData.disease || responseData.success)) {
        setResult(responseData);
        if (responseData.saved === false) {
          const token = await getToken();
          setHistoryWarning(
            token
              ? 'Analysis completed, but it could not be saved to history.'
              : 'Log in to save this result to your analysis history.'
          );
        }
      } else {
        setError('No disease detected in response');
      }
    } catch (err) {
      if (err?.code === 'GUEST_ANALYSIS_LIMIT') return;
      let errorMsg = 'Failed to analyze image. Please try again.';
      if (err.response?.data?.error) {
        errorMsg = err.response.data.error;
      } else if (err.code === 'ECONNABORTED' || err.message.includes('timeout')) {
        errorMsg = 'Request timeout. First run may take 1-2 minutes while models initialize. Try again.';
      } else if (err.message === 'Network Error') {
        errorMsg = 'Network unavailable. The analysis was queued and will retry when you reconnect.';
      } else if (err.message) {
        errorMsg = err.message;
      }
      if (err?.name === 'CanceledError' || err?.name === 'AbortError') return;
      setError(errorMsg);
    } finally {
      setAnalyzing(false);
    }
  };

  const getDiseaseInfo = (diseaseName) => {
    // Normalize disease name - handle different formats from model
    let normalizedName = diseaseName;

    // Map common variations to expected names
    const diseaseMapping = {
      'healthy': 'Healthy',
      'footrot': 'Footrot',
      'pollu': 'Pollu_Disease',
      'pollu_disease': 'Pollu_Disease',
      'slow-decline': 'Slow-Decline',
      'slow_decline': 'Slow-Decline',
      'slowdecline': 'Slow_Decline',
      'leaf-blight': 'Leaf_Blight',
      'leaf_blight': 'Leaf_Blight',
      'leafblight': 'Leaf_Blight',
      'yellow-mottle': 'Yellow_Mottle_Virus',
      'yellow_mottle': 'Yellow_Mottle_Virus',
      'yellow_mottle_virus': 'Yellow_Mottle_Virus',
      'ymv': 'Yellow_Mottle_Virus'
    };

    // Check if we need to normalize the name
    const lowerName = diseaseName?.toLowerCase?.() || '';
    if (diseaseMapping[lowerName]) {
      normalizedName = diseaseMapping[lowerName];
    }

    return diseaseRecommendations[normalizedName] || {
      iconName: 'leaf',
      title: `${diseaseName || 'Unknown'} Disease`,
      description: 'Unable to identify the disease. The model returned: ' + diseaseName,
      actions: ['Consult agricultural expert', 'Get professional diagnosis', 'Check backend logs for model output'],
      color: colors.textLight
    };
  };

  const getLeafAdvisory = (diseaseName) => {
    const diseaseMapping = {
      'healthy': 'Healthy',
      'footrot': 'Footrot',
      'pollu': 'Pollu_Disease',
      'pollu_disease': 'Pollu_Disease',
      'slow-decline': 'Slow_Decline',
      'slow_decline': 'Slow_Decline',
      'slowdecline': 'Slow_Decline',
      'leaf-blight': 'Leaf_Blight',
      'leaf_blight': 'Leaf_Blight',
      'leafblight': 'Leaf_Blight',
      'yellow-mottle': 'Yellow_Mottle_Virus',
      'yellow_mottle': 'Yellow_Mottle_Virus',
      'yellow_mottle_virus': 'Yellow_Mottle_Virus',
      'ymv': 'Yellow_Mottle_Virus'
    };

    const lowerName = diseaseName?.toLowerCase?.() || '';
    const normalizedName = diseaseMapping[lowerName] || diseaseName;
    return leafAdvisoryGuide[normalizedName] || null;
  };

  const handleClearImage = () => {
    setImage(null);
    setImageUri(null);
    setResult(null);
    setError(null);
    setHistoryWarning(null);
  };

  const resultInfo = result ? getDiseaseInfo(result.disease) : null;

  // Show real-time analyzer if in realtime mode
  if (analysisMode === 'realtime') {
    return (
      <RealtimeLeafAnalyzer
        navigation={navigation}
        onExitLive={() => setAnalysisMode('standard')}
      />
    );
  }

  return (
    <AppSafeAreaView style={styles.container}>
      <AppStatusBar barStyle="light-content" backgroundColor="#09251C" translucent={false} />

      <AppView style={styles.header}>
        <AppTouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </AppTouchableOpacity>
        <AppView style={styles.headerText}>
          <AppText style={styles.title}>{isTagalog ? 'Pagsusuri ng dahon' : 'Leaf analysis'}</AppText>
          <AppText style={styles.subtitle}>
            {isTagalog ? 'Kuhanan ng litrato ang dahon ng paminta.' : 'Take a photo to check your pepper leaf.'}
          </AppText>
        </AppView>
        <AppTouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={styles.settingsButton}
          accessibilityRole="button"
          accessibilityLabel={isTagalog ? 'Buksan ang mga setting' : 'Open settings'}
        >
          <Feather name="settings" size={23} color="#FFFFFF" />
        </AppTouchableOpacity>
      </AppView>

      <AppView style={styles.modePicker}>
        <AppTouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: analysisMode === 'standard' }}
          style={[styles.modeButton, analysisMode === 'standard' && styles.modeButtonSelected]}
          onPress={() => {
            setAnalysisMode('standard');
            setResult(null);
            setError(null);
          }}
        >
          <Feather name="camera" size={16} color={analysisMode === 'standard' ? '#09251C' : '#D8E6DF'} />
          <AppText style={[styles.modeText, analysisMode === 'standard' && styles.modeTextSelected]}>
            {isTagalog ? 'Isang litrato' : 'Single photo'}
          </AppText>
        </AppTouchableOpacity>
        <AppTouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: analysisMode === 'realtime' }}
          style={[styles.modeButton, analysisMode === 'realtime' && styles.modeButtonSelected]}
          onPress={() => setAnalysisMode('realtime')}
        >
          <Feather name="radio" size={16} color={analysisMode === 'realtime' ? '#09251C' : '#D8E6DF'} />
          <AppText style={[styles.modeText, analysisMode === 'realtime' && styles.modeTextSelected]}>
            {isTagalog ? 'Live scan' : 'Live scan'}
          </AppText>
        </AppTouchableOpacity>
      </AppView>

      <ScrollView
        style={styles.photoScrollView}
        contentContainerStyle={styles.photoScrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <AppView style={styles.photoContent}>
          <AppView style={styles.languageSection}>
            <AppText style={styles.languageTitle}>{isTagalog ? 'Wika' : 'Language'}</AppText>
            <AppView style={styles.languageOptions}>
              {[
                { value: 'en', label: 'English' },
                { value: 'tagalog', label: 'Filipino' },
              ].map((option) => (
                <AppTouchableOpacity
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: language === option.value }}
                  onPress={() => setLanguage(option.value)}
                  style={[styles.languageOption, language === option.value && styles.languageOptionSelected]}
                >
                  <AppText style={[
                    styles.languageOptionText,
                    language === option.value && styles.languageOptionTextSelected,
                  ]}>
                    {option.label}
                  </AppText>
                </AppTouchableOpacity>
              ))}
            </AppView>
          </AppView>

          <AppView
            style={styles.cameraFrame}
          >
            {cameraOpen || !imageUri ? (
              <>
                {permission?.granted ? (
                  <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
                ) : (
                  <AppView style={styles.photoPermissionPanel}>
                    <Feather name="camera" size={30} color="#79D9A5" />
                    <AppText style={styles.photoPermissionTitle}>
                      {isTagalog ? 'Kailangan ng pahintulot sa camera' : 'Camera access is needed'}
                    </AppText>
                    <AppText style={styles.photoPermissionText}>
                      {isTagalog
                        ? 'Payagan ang camera para kumuha ng litrato ng dahon ng paminta.'
                        : 'Allow camera access to take a pepper leaf photo.'}
                    </AppText>
                    <AppTouchableOpacity
                      style={[styles.allowButton, styles.photoAllowButton]}
                      onPress={() => {
                        if (permission?.canAskAgain === false) {
                          Linking.openSettings();
                        } else {
                          requestPermission();
                        }
                      }}
                    >
                      <AppText style={styles.photoAllowButtonText}>
                        {permission?.canAskAgain === false
                          ? (isTagalog ? 'Buksan ang settings' : 'Open settings')
                          : (isTagalog ? 'Payagan ang camera' : 'Allow camera')}
                      </AppText>
                    </AppTouchableOpacity>
                  </AppView>
                )}
                {permission?.granted && !imageUri && (
                  <>
                    <AppView pointerEvents="none" style={styles.targetGuide}>
                      <AppView style={styles.guideCornerTopLeft} />
                      <AppView style={styles.guideCornerTopRight} />
                      <AppView style={styles.guideCornerBottomLeft} />
                      <AppView style={styles.guideCornerBottomRight} />
                    </AppView>
                    <AppView pointerEvents="none" style={styles.photoInstructionsOverlay}>
                      <AppText style={styles.photoInstructionsTitle}>
                        {isTagalog ? 'Igitna ang dahon ng paminta' : 'Center the pepper leaf'}
                      </AppText>
                      <AppText style={styles.photoInstructionsText}>
                        {isTagalog
                          ? 'Panatilihing kita ang dahon at huwag galawin ang telepono.'
                          : 'Keep the leaf in view and hold your phone steady.'}
                      </AppText>
                    </AppView>
                  </>
                )}
              </>
            ) : imageUri ? (
              <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <AppView style={styles.photoPlaceholder}>
                <MaterialCommunityIcons name="image-plus" size={48} color="#79D9A5" />
                <AppText style={styles.placeholderText}>
                  {isTagalog ? 'Walang napiling larawan' : 'No image selected'}
                </AppText>
                <AppText style={styles.placeholderSubtext}>
                  {isTagalog
                    ? 'Kumuha ng litrato o pumili ng larawan ng dahon mula sa gallery.'
                    : 'Take a photo or choose a leaf image from your gallery.'}
                </AppText>
              </AppView>
            )}
            {cameraOpen && permission?.granted && analyzing && (
              <AppView style={styles.analyzingBadge}>
                <ActivityIndicator size="small" color="#09251C" />
                <AppText style={styles.analyzingText}>Analyzing...</AppText>
              </AppView>
            )}
          </AppView>

          <AppView style={styles.photoBottomControls}>
            <AppView style={styles.photoStatusCard}>
              <AppText style={styles.photoStatusTitle}>
                {analyzing
                ? (isTagalog ? 'Sinusuri sa teleponong ito…' : 'Analyzing on this phone…')
                  : result
                  ? (isTagalog ? 'Tapos na ang pagsusuri' : 'Analysis complete')
                    : imageUri
                    ? (isTagalog ? 'Handa nang suriin' : 'Ready to analyze')
                    : !permission?.granted
                      ? (isTagalog ? 'Kailangan ng pahintulot sa camera' : 'Camera access is needed')
                      : (isTagalog ? 'Itutok ang camera sa dahon ng paminta' : 'Point the camera at a pepper leaf')}
              </AppText>
              {error && <AppText numberOfLines={3} style={styles.photoErrorDetail}>{error}</AppText>}
            </AppView>

            {(cameraOpen || (!imageUri && permission?.granted)) ? (
              <AppTouchableOpacity
                accessibilityRole="button"
                disabled={analyzing}
                onPress={capturePhoto}
                style={[styles.photoPrimaryButton, analyzing && styles.disabledButton]}
              >
                {analyzing
                  ? <ActivityIndicator color="#09251C" />
                  : <Feather name="camera" size={19} color="#09251C" />}
                <AppText style={styles.photoPrimaryButtonText}>
                  {isTagalog ? 'Kumuha ng litrato' : 'Capture photo'}
                </AppText>
              </AppTouchableOpacity>
            ) : imageUri ? (
              <>
                <AppTouchableOpacity
                  accessibilityRole="button"
                  disabled={analyzing}
                  onPress={handleAnalyze}
                  style={[styles.photoPrimaryButton, analyzing && styles.disabledButton]}
                >
                  {analyzing
                    ? <ActivityIndicator color="#09251C" />
                    : <Feather name="zap" size={19} color="#09251C" />}
                  <AppText style={styles.photoPrimaryButtonText}>
                    {analyzing
                      ? (isTagalog ? 'Sinusuri…' : 'Analyzing...')
                      : (isTagalog ? 'Suriin ang dahon' : 'Analyze leaf')}
                  </AppText>
                </AppTouchableOpacity>
                <AppView style={styles.photoSecondaryActions}>
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    onPress={handleClearImage}
                    style={[styles.photoSecondaryButton, styles.photoSecondaryActionItem]}
                  >
                    <Feather name="x" size={16} color="#D8E6DF" />
                    <AppText style={styles.photoSecondaryButtonText}>
                      {isTagalog ? 'Alisin ang larawan' : 'Clear image'}
                    </AppText>
                  </AppTouchableOpacity>
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    onPress={openCamera}
                    style={[styles.photoRetakeButton, styles.photoSecondaryActionItem]}
                  >
                    <Feather name="camera" size={16} color="#D8E6DF" />
                    <AppText style={styles.photoRetakeText}>
                      {isTagalog ? 'Kumuha ulit' : 'Take another'}
                    </AppText>
                  </AppTouchableOpacity>
                </AppView>
              </>
            ) : (
              <AppView style={styles.photoSecondaryActions}>
                <AppTouchableOpacity
                  accessibilityRole="button"
                  onPress={openCamera}
                  style={[
                    permission?.granted ? styles.photoPrimaryButton : styles.photoSecondaryButton,
                    styles.photoSecondaryActionItem,
                  ]}
                >
                  <Feather
                    name="camera"
                    size={18}
                    color={permission?.granted ? '#09251C' : '#D8E6DF'}
                  />
                  <AppText style={permission?.granted
                    ? styles.photoPrimaryButtonText
                    : styles.photoSecondaryButtonText}
                  >
                    {isTagalog ? 'Buksan ang camera' : 'Open camera'}
                  </AppText>
                </AppTouchableOpacity>
                <AppTouchableOpacity
                  accessibilityRole="button"
                  onPress={pickImageFromGallery}
                  style={[styles.photoSecondaryButton, styles.photoSecondaryActionItem]}
                >
                  <Feather name="image" size={16} color="#D8E6DF" />
                  <AppText style={styles.photoSecondaryButtonText}>
                    {isTagalog ? 'Gallery' : 'Gallery'}
                  </AppText>
                </AppTouchableOpacity>
              </AppView>
            )}

            {__DEV__ && (
              <AppTouchableOpacity
                accessibilityRole="button"
                style={styles.devButton}
                onPress={() => navigation.navigate('OnnxWasmPoc')}
              >
                <AppText style={styles.devButtonText}>Test local ML in Expo Go</AppText>
              </AppTouchableOpacity>
            )}

            <AppText style={styles.photoOfflineNotice}>
              {isTagalog
                ? 'Ginagawa ang pagsusuri sa app. Internet lang ang kailangan para mag-save ng resulta.'
                : 'Analysis runs on the app. Internet is needed only to save results.'}
            </AppText>
          </AppView>

          {result && (
            <>
              <AppView style={styles.photoResultsHeader}>
                <AppText style={styles.photoSectionTitle}>Results</AppText>
                <AppText style={styles.photoCountText}>{result.confidence}% confidence</AppText>
              </AppView>
              <AppView style={[
                styles.card,
                { borderColor: (resultInfo?.color || '#79D9A5'), borderTopWidth: 4 },
              ]}>
                <AppView style={styles.resultHeader}>
                  <AppView style={styles.resultTitleRow}>
                    <AppView style={[styles.resultBadge, { backgroundColor: '#244B3B' }]}>
                      <MaterialCommunityIcons
                        name={resultInfo?.iconName || 'leaf'}
                        size={20}
                        color={resultInfo?.color || '#79D9A5'}
                      />
                    </AppView>
                    <AppView style={{ flex: 1 }}>
                      <AppText style={styles.resultTitle}>
                        {resultInfo?.title || result.disease || 'Analysis complete'}
                      </AppText>
                      <AppText style={styles.confidence}>{result.confidence}% Confidence</AppText>
                    </AppView>
                  </AppView>
                </AppView>

                {historyWarning && (
                  <AppView style={styles.historyWarning}>
                    <AppText style={styles.historyWarningText}>{historyWarning}</AppText>
                    {!user && (
                      <AppTouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.loginLink}>
                        <AppText style={styles.loginLinkText}>Log in to save</AppText>
                      </AppTouchableOpacity>
                    )}
                  </AppView>
                )}

                <AppText style={styles.description}>
                  {resultInfo?.description || 'Analysis completed successfully.'}
                </AppText>

                {resultInfo?.actions && (
                  <AppView style={styles.recommendationsBox}>
                    <AppText style={styles.recommendationsTitle}>Recommended actions</AppText>
                    {resultInfo.actions.map((action, idx) => (
                      <AppView key={idx} style={styles.actionItem}>
                        <MaterialCommunityIcons
                          name="check"
                          size={16}
                          color={resultInfo.color}
                          style={styles.actionCheck}
                        />
                        <AppText style={styles.actionText}>{action}</AppText>
                      </AppView>
                    ))}
                  </AppView>
                )}

                {(() => {
                  const advisory = getLeafAdvisory(result?.disease);
                  if (!advisory) return null;
                  return (
                    <AppView style={styles.adviceCard}>
                      <AppView style={styles.adviceHeader}>
                        <AppText style={styles.adviceTitle}>Advisory guide</AppText>
                        <AppText style={[styles.adviceStatus, { color: resultInfo?.color || '#79D9A5' }]}>
                          {advisory.status}
                        </AppText>
                      </AppView>
                      {[
                        ['Description', advisory.description],
                        ['Common Symptoms', advisory.commonSymptoms],
                        ['Prevention', advisory.prevention],
                        ['Treatment', advisory.treatment],
                        ['Primary Advice', advisory.primaryAdvice],
                      ].map(([label, value]) => (
                        <AppView key={label} style={styles.adviceSection}>
                          <AppText style={styles.adviceLabel}>{label}</AppText>
                          <AppText style={styles.adviceText}>{value}</AppText>
                        </AppView>
                      ))}
                      <AppView style={styles.adviceSection}>
                        <AppText style={styles.adviceLabel}>Advanced Pro-Tip</AppText>
                        {advisory.advancedProTips.map((tip, idx) => (
                          <AppView key={idx} style={styles.adviceBulletRow}>
                            <AppView style={styles.adviceDot} />
                            <AppText style={styles.adviceText}>{tip}</AppText>
                          </AppView>
                        ))}
                      </AppView>
                    </AppView>
                  );
                })()}

                {result.confidence && (
                  <AppView style={styles.confidenceBox}>
                    <AppText style={styles.confidenceTitle}>Analysis confidence</AppText>
                    <AppView style={styles.confidenceBar}>
                      <AppView
                        style={[
                          styles.confidenceFill,
                          {
                            width: `${result.confidence}%`,
                            backgroundColor: result.confidence > 85 ? '#79D9A5' : '#FFD166',
                          },
                        ]}
                      />
                    </AppView>
                    <AppText style={styles.confidencePercent}>{result.confidence}% Confidence</AppText>
                  </AppView>
                )}

                <AppTouchableOpacity
                  style={styles.analyzeAgainButton}
                  onPress={handleClearImage}
                >
                  <Feather name="refresh-cw" size={18} color="#09251C" />
                  <AppText style={styles.analyzeAgainText}>Analyze another leaf</AppText>
                </AppTouchableOpacity>
              </AppView>
            </>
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
  modeSelector: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    padding: 6,
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  modeButtonActive: {
    backgroundColor: '#F4E9C6',
    borderWidth: 1,
    borderColor: '#E6D9B0',
  },
  modeButtonText: {
    color: '#5A6B63',
    fontWeight: '600',
    fontSize: 13,
  },
  modeButtonTextActive: {
    color: '#0E3B2E',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  heroWrap: {
    paddingHorizontal: 4,
    marginBottom: 18,
  },
  heroGlow: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(43, 182, 115, 0.22)',
    top: -20,
    right: -20,
  },
  heroRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    bottom: -30,
    left: -10,
  },
  titleContainer: {
    alignItems: 'center',
    borderRadius: 20,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 6,
  },
  heroChips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  heroChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  heroChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  logoImage: {
    width: 72,
    height: 72,
    resizeMode: 'contain',
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
    textAlign: 'center',
  },
  sectionHeader: {
    marginBottom: 10,
    marginTop: 6,
  },
  sectionKicker: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1.6,
    color: '#5A6B63',
    marginBottom: 4,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0E3B2E',
  },
  imageSection: {
    borderWidth: 1,
    borderRadius: 18,
    borderColor: '#DDE7E1',
    padding: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    minHeight: 280,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  selectedImage: {
    width: '100%',
    height: 260,
    borderRadius: 16,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 260,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  cameraPreview: {
    width: '100%',
    height: '100%',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 14,
  },
  captureButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 14,
  },
  captureButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  clearButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 8,
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    color: '#0E3B2E',
  },
  placeholderSubtext: {
    fontSize: 13,
    marginTop: 6,
    color: '#5A6B63',
    fontWeight: '500',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  errorBox: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
    gap: 12,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  analyzeButton: {
    flexDirection: 'row',
    paddingVertical: 18,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    shadowColor: '#2BB673',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  analyzeButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 18,
  },
  resultHeader: {
    marginBottom: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E6ECE8',
  },
  resultTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  confidence: {
    fontSize: 13,
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'left',
  },
  recommendationsBox: {
    backgroundColor: '#EAF6F0',
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#DDE7E1',
  },
  recommendationsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0E3B2E',
    marginBottom: 14,
  },
  actionItem: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  actionCheck: {
    marginRight: 10,
    marginTop: 2,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
    lineHeight: 20,
  },
  predictionsBox: {
    backgroundColor: '#F3F7F4',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  predictionsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0E3B2E',
    marginBottom: 12,
  },
  confidenceBox: {
    backgroundColor: '#F3F7F4',
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    borderLeftWidth: 4,
    borderLeftColor: '#F2A93B',
  },
  confidenceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0E3B2E',
    marginBottom: 14,
  },
  confidenceBar: {
    height: 12,
    backgroundColor: '#E0E0E0',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 12,
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 8,
  },
  confidencePercent: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0E3B2E',
    textAlign: 'center',
  },
  detectionItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#0E3B2E',
  },
  detectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5A6B63',
    marginBottom: 4,
  },
  detectionValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0E3B2E',
  },
  predictionRow: {
    marginBottom: 12,
  },
  diseaseName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0E3B2E',
    marginBottom: 4,
  },
  predictionBar: {
    height: 8,
    backgroundColor: '#DDE7E1',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  predictionFill: {
    height: '100%',
    borderRadius: 4,
  },
  confidenceValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0E3B2E',
    textAlign: 'right',
  },
  analyzeAgainButton: {
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  analyzeAgainText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDE7E1',
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  adviceCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 18,
    backgroundColor: '#F9FBFA',
  },
  adviceHeader: {
    marginBottom: 12,
  },
  adviceTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0E3B2E',
    marginBottom: 4,
  },
  adviceStatus: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  adviceSection: {
    marginBottom: 12,
  },
  adviceLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0E3B2E',
    marginBottom: 6,
  },
  adviceText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#5A6B63',
  },
  adviceBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  adviceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  container: {
    flex: 1,
    backgroundColor: '#09251C',
  },
  header: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    marginLeft: 8,
  },
  headerSpacer: {
    width: 34,
  },
  settingsButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: '#0877E8',
    borderWidth: 3,
    borderColor: '#0755B8',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
  },
  subtitle: {
    color: '#B9D2C4',
    fontSize: 15,
    marginTop: 2,
  },
  modePicker: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginVertical: 8,
    padding: 4,
    backgroundColor: '#173A2D',
    borderRadius: 12,
  },
  modeButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 9,
  },
  modeButtonSelected: {
    backgroundColor: '#79D9A5',
  },
  modeText: {
    color: '#D8E6DF',
    fontSize: 16,
    fontWeight: '600',
  },
  modeTextSelected: {
    color: '#09251C',
  },
  photoScrollView: {
    flex: 1,
  },
  photoScrollContent: {
    flexGrow: 1,
  },
  photoContent: {
    flex: 1,
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 8,
  },
  cameraFrame: {
    flex: 1,
    alignSelf: 'stretch',
    width: '100%',
    minHeight: 240,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#13251D',
  },
  languageSection: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#173A2D',
  },
  languageTitle: {
    color: '#E1EEE6',
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  languageOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
  },
  languageOption: {
    minWidth: 62,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#244B3B',
  },
  languageOptionSelected: {
    backgroundColor: '#79D9A5',
  },
  languageOptionText: {
    color: '#D8E6DF',
    fontSize: 14,
    fontWeight: '700',
  },
  languageOptionTextSelected: {
    color: '#09251C',
  },
  photoBottomControls: {
    gap: 6,
  },
  photoStatusCard: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#173A2D',
  },
  photoStatusTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  photoErrorDetail: {
    color: '#FFD0D0',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 3,
  },
  photoPlaceholder: {
    flex: 1,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  placeholderText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  placeholderSubtext: {
    color: '#BCD1C4',
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  photoPrimaryButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#79D9A5',
  },
  photoPrimaryButtonText: {
    color: '#09251C',
    fontSize: 18,
    fontWeight: '800',
  },
  photoSecondaryActions: {
    flexDirection: 'row',
    gap: 8,
  },
  photoSecondaryActionItem: {
    flex: 1,
    paddingHorizontal: 10,
  },
  photoSecondaryButton: {
    minHeight: 40,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#79D9A5',
    borderRadius: 11,
    backgroundColor: '#173A2D',
  },
  photoSecondaryButtonText: {
    color: '#D8E6DF',
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  photoRetakeButton: {
    minHeight: 40,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#35624D',
    borderRadius: 11,
    backgroundColor: '#102D22',
  },
  photoRetakeText: {
    color: '#D8E6DF',
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
  photoOfflineNotice: {
    color: '#AFC4B7',
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
  devButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#244B3B',
  },
  devButtonText: {
    color: '#D8E6DF',
    fontSize: 13,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.55,
  },
  photoPermissionPanel: {
    flex: 1,
    minHeight: 300,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPermissionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 7,
  },
  photoPermissionText: {
    color: '#C4D8CC',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 3,
  },
  photoAllowButton: {
    marginTop: 8,
  },
  allowButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#79D9A5',
  },
  photoAllowButtonText: {
    color: '#09251C',
    fontSize: 14,
    fontWeight: '700',
  },
  targetGuide: {
    ...StyleSheet.absoluteFillObject,
  },
  guideCornerTopLeft: {
    position: 'absolute',
    left: '12%',
    top: '22%',
    width: 30,
    height: 30,
    borderLeftWidth: 3,
    borderTopWidth: 3,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  guideCornerTopRight: {
    position: 'absolute',
    right: '12%',
    top: '22%',
    width: 30,
    height: 30,
    borderRightWidth: 3,
    borderTopWidth: 3,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  guideCornerBottomLeft: {
    position: 'absolute',
    left: '12%',
    bottom: '22%',
    width: 30,
    height: 30,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  guideCornerBottomRight: {
    position: 'absolute',
    right: '12%',
    bottom: '22%',
    width: 30,
    height: 30,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  photoInstructionsOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(9, 37, 28, 0.78)',
  },
  photoInstructionsTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  photoInstructionsText: {
    color: '#D8E6DF',
    fontSize: 14,
    lineHeight: 19,
    marginTop: 2,
  },
  analyzingBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  analyzingText: {
    color: '#09251C',
    fontSize: 15,
    fontWeight: '600',
  },
  photoResultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  photoSectionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  photoCountText: {
    color: '#79D9A5',
    fontSize: 14,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#102D22',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  resultHeader: {
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#244B3B',
  },
  resultTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
  },
  confidence: {
    color: '#BCD1C4',
    fontSize: 13,
    fontWeight: '600',
  },
  historyWarning: {
    backgroundColor: '#173A2D',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  historyWarningText: {
    color: '#FFD166',
    fontSize: 13,
    fontWeight: '600',
  },
  loginLink: {
    marginTop: 8,
  },
  loginLinkText: {
    color: '#79D9A5',
    fontSize: 13,
    fontWeight: '700',
  },
  description: {
    color: '#BCD1C4',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  recommendationsBox: {
    backgroundColor: '#173A2D',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#35624D',
  },
  recommendationsTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
  },
  actionItem: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'flex-start',
  },
  actionCheck: {
    marginRight: 10,
    marginTop: 2,
  },
  actionText: {
    color: '#E1EEE6',
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  adviceCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#35624D',
    padding: 14,
    marginBottom: 14,
    backgroundColor: '#173A2D',
  },
  adviceHeader: {
    marginBottom: 10,
  },
  adviceTitle: {
    color: '#79D9A5',
    fontSize: 16,
    fontWeight: '800',
  },
  adviceStatus: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  adviceSection: {
    marginBottom: 10,
  },
  adviceLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 5,
  },
  adviceText: {
    color: '#BCD1C4',
    fontSize: 13,
    lineHeight: 18,
  },
  adviceBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  adviceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
    backgroundColor: '#79D9A5',
  },
  confidenceBox: {
    backgroundColor: '#173A2D',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#35624D',
  },
  confidenceTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
  },
  confidenceBar: {
    height: 10,
    backgroundColor: '#244B3B',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 10,
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 8,
  },
  confidencePercent: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  analyzeAgainButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: '#79D9A5',
  },
  analyzeAgainText: {
    color: '#09251C',
    fontSize: 15,
    fontWeight: '800',
  },
});


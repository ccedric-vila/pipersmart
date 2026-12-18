import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  Alert,
  Platform,
  Modal,
  ScrollView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import ObjectDetectionOverlay from './ObjectDetectionOverlay';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { getToken, getUser } from '../../utils/helpers';
import useDiseaseAnalysis from '../../../hooks/useDiseaseAnalysis';
import { ensureGuestAnalysisAllowance } from '../../../utils/diseaseAnalysisService';
import { useAppPreferences } from '../../../context/AppPreferencesContext';

export default function RealtimeLeafAnalyzer({ navigation, onExitLive }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [isActive, setIsActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [diseaseInfo, setDiseaseInfo] = useState(null);
  const [latestPhoto, setLatestPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const cameraRef = useRef(null);
  const analyzeIntervalRef = useRef(null);
  const { analyze } = useDiseaseAnalysis('leaf', navigation);
  const { language, setLanguage } = useAppPreferences();
  const isTagalog = language === 'tagalog';

  const colors = {
    primary: '#0E3B2E',
    primaryLight: '#2BB673',
    background: '#F3F7F4',
    text: '#0E3B2E',
    textLight: '#5A6B63',
    danger: '#E2554D',
    success: '#2BB673',
    warning: '#F2A93B',
    accent: '#C9A227',
  };

  const diseaseColors = {
    'Healthy': colors.success,
    'Footrot': colors.danger,
    'Pollu_Disease': colors.warning,
    'Slow_Decline': colors.warning,
    'Leaf_Blight': colors.danger,
    'Yellow_Mottle_Virus': colors.danger,
  };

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

  const getDiseaseInfo = (diseaseName) => {
    let normalizedName = diseaseName;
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
    if (diseaseMapping[lowerName]) {
      normalizedName = diseaseMapping[lowerName];
    }
    return diseaseRecommendations[normalizedName] || {
      iconName: 'leaf',
      title: `${diseaseName || 'Unknown'} Disease`,
      description: 'Unable to identify the disease.',
      actions: ['Consult agricultural expert', 'Get professional diagnosis'],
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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (analyzeIntervalRef.current) {
        clearInterval(analyzeIntervalRef.current);
      }
    };
  }, []);

  const captureAndAnalyze = async () => {
    if (!cameraRef.current || analyzing) return;

    try {
      setAnalyzing(true);

      // Capture photo from camera
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.5, // Lower quality for faster processing
      });

      if (!photo) {
        setAnalyzing(false);
        return;
      }

      // Create FormData with image
      const photoName = `realtime_${Date.now()}.jpg`;
      const photoPayload = {
        uri: photo.uri,
        type: 'image/jpeg',
        name: photoName,
        width: photo.width,
        height: photo.height,
      };
      setLatestPhoto(photoPayload);
      const responseData = await analyze(photoPayload);

      if (responseData && responseData.disease) {
        setResult(responseData);
        const info = getDiseaseInfo(responseData.disease);
        setDiseaseInfo(info);
        setShowResultModal(true);
        setIsActive(false);
        setError(null);
      } else if (responseData?.success === false) {
        setError(responseData.error || 'No disease detected');
      }
    } catch (err) {
      if (err?.code === 'GUEST_ANALYSIS_LIMIT') {
        setIsActive(false);
        return;
      }
      if (err?.name === 'CanceledError' || err?.name === 'AbortError') return;
      setError(err?.response?.data?.error || 'Connection failed - check backend');
    } finally {
      setAnalyzing(false); // Allow next capture only after response
    }
  };

  const startRealTimeAnalysis = async () => {
    if (!(await ensureGuestAnalysisAllowance(navigation))) return;
    setIsActive(true);
    setError(null);
    setResult(null);
    setLatestPhoto(null);

    // Capture ONE frame only
    await captureAndAnalyze();
  };

  const stopRealTimeAnalysis = () => {
    setIsActive(false);
    if (analyzeIntervalRef.current) {
      clearInterval(analyzeIntervalRef.current);
      analyzeIntervalRef.current = null;
    }
    setLatestPhoto(null);
  };

  const handleSaveResult = async () => {
    if (!result || !latestPhoto || saving) return;

    try {
      setSaving(true);
      const token = await getToken();
      if (!token) {
        Alert.alert(
          'Login required',
          'Log in to save this analysis result.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Log in', onPress: () => navigation.navigate('Login') },
            {
              text: 'Create account',
              onPress: () => navigation.navigate('Register', { role: 'farmer' }),
            },
          ]
        );
        return;
      }

      const formData = new FormData();
      formData.append('image', latestPhoto);
      formData.append('disease', result.disease);
      formData.append('confidence', String(result.confidence || 0));
      formData.append('processingTime', String(result.processingTime || 0));
      if (result.detections) {
        formData.append('detections', JSON.stringify(result.detections));
      }

      await axios.post(
        `${BACKEND_URL}/api/v1/predict/leaf-save`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`,
          },
          timeout: 60000,
        }
      );

      setShowResultModal(false);
      setResult(null);
      setDiseaseInfo(null);
      setLatestPhoto(null);
    } catch (err) {
      Alert.alert('Save Failed', 'Unable to save this result. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelResult = () => {
    setShowResultModal(false);
    setResult(null);
    setDiseaseInfo(null);
    setLatestPhoto(null);
  };

  // Handle permission request with dialog
  const handlePermissionRequest = async () => {
    try {
      const result = await requestPermission();

      if (!result.granted) {
        const platformMsg = Platform.OS === 'android'
          ? 'Open Settings > Apps > PiperSmart > Permissions > Camera and enable it'
          : 'Open Settings > PiperSmart > Camera and enable it';

        Alert.alert(
          'Camera Permission Denied',
          `Camera access is required for real-time analysis.\n\n${platformMsg}`,
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request camera permission');
    }
  };

  return (
    <AppSafeAreaView style={styles.container}>
      <AppStatusBar barStyle="light-content" backgroundColor="#09251C" translucent={false} />

      <AppView style={styles.analysisHeader}>
        <AppTouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.analysisBackButton}
          accessibilityRole="button"
          accessibilityLabel={isTagalog ? 'Bumalik' : 'Go back'}
        >
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </AppTouchableOpacity>
        <AppView style={styles.analysisHeaderText}>
          <AppText style={styles.analysisTitle}>{isTagalog ? 'Pagsusuri ng dahon' : 'Leaf analysis'}</AppText>
          <AppText style={styles.analysisSubtitle}>
            {isTagalog ? 'Itutok ang camera para live na suriin ang dahon.' : 'Point the camera to scan leaves live.'}
          </AppText>
        </AppView>
        <AppTouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={styles.analysisSettingsButton}
          accessibilityRole="button"
          accessibilityLabel={isTagalog ? 'Buksan ang mga setting' : 'Open settings'}
        >
          <Feather name="settings" size={23} color="#FFFFFF" />
        </AppTouchableOpacity>
      </AppView>

      <AppView style={styles.analysisModePicker}>
        <AppTouchableOpacity
          accessibilityRole="button"
          onPress={onExitLive}
          style={styles.analysisModeButton}
        >
          <Feather name="camera" size={16} color="#D8E6DF" />
          <AppText style={styles.analysisModeText}>{isTagalog ? 'Isang litrato' : 'Single photo'}</AppText>
        </AppTouchableOpacity>
        <AppView style={[styles.analysisModeButton, styles.analysisModeButtonSelected]}>
          <Feather name="radio" size={16} color="#09251C" />
          <AppText style={[styles.analysisModeText, styles.analysisModeTextSelected]}>
            {isTagalog ? 'Live scan' : 'Live scan'}
          </AppText>
        </AppView>
      </AppView>

      <AppView style={styles.analysisContent}>
        <AppView style={styles.analysisLanguageSection}>
          <AppText style={styles.analysisLanguageTitle}>{isTagalog ? 'Wika' : 'Language'}</AppText>
          <AppView style={styles.analysisLanguageOptions}>
            {[
              { value: 'en', label: 'English' },
              { value: 'tagalog', label: 'Filipino' },
            ].map((option) => (
              <AppTouchableOpacity
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: language === option.value }}
                onPress={() => setLanguage(option.value)}
                style={[
                  styles.analysisLanguageOption,
                  language === option.value && styles.analysisLanguageOptionSelected,
                ]}
              >
                <AppText style={[
                  styles.analysisLanguageOptionText,
                  language === option.value && styles.analysisLanguageOptionTextSelected,
                ]}>
                  {option.label}
                </AppText>
              </AppTouchableOpacity>
            ))}
          </AppView>
        </AppView>

        <AppView style={styles.analysisCameraFrame}>
          {permission?.granted ? (
            <>
              <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
              <AppView style={styles.analysisFrameGuide}>
                <AppView style={styles.cornerTopLeft} />
                <AppView style={styles.cornerTopRight} />
                <AppView style={styles.cornerBottomLeft} />
                <AppView style={styles.cornerBottomRight} />
                <AppText style={styles.frameGuideText}>
                  {isTagalog ? 'Iposisyon dito ang dahon' : 'Position leaf here'}
                </AppText>
              </AppView>
            </>
          ) : (
            <AppView style={styles.analysisPermissionPanel}>
              <Feather name="camera" size={30} color="#79D9A5" />
              <AppText style={styles.analysisPermissionTitle}>
                {isTagalog ? 'Kailangan ng pahintulot sa camera' : 'Camera access is needed'}
              </AppText>
              <AppText style={styles.analysisPermissionText}>
                {isTagalog
                  ? 'Payagan ang camera para live na suriin ang dahon.'
                  : 'Allow camera access to scan pepper leaves live.'}
              </AppText>
              <AppTouchableOpacity
                style={styles.analysisPermissionButton}
                onPress={handlePermissionRequest}
              >
                <AppText style={styles.analysisPermissionButtonText}>
                  {isTagalog ? 'Payagan ang camera' : 'Allow camera'}
                </AppText>
              </AppTouchableOpacity>
            </AppView>
          )}
          {isActive && (
            <AppView style={styles.analysisLiveBadge}>
              <AppView style={styles.analysisLiveDot} />
              <AppText style={styles.analysisLiveBadgeText}>LIVE</AppText>
            </AppView>
          )}
          {result && (
            <AppView style={[
              styles.analysisResultOverlay,
              { borderColor: diseaseColors[result.disease] || '#79D9A5' },
            ]}>
              <AppText style={styles.diseaseLabel}>{result.disease}</AppText>
              <AppText style={[styles.confidenceText, { color: '#79D9A5' }]}>
                {result.confidence}% {isTagalog ? 'kumpiyansa' : 'confidence'}
              </AppText>
            </AppView>
          )}
          {error && (
            <AppView style={styles.analysisErrorOverlay}>
              <Feather name="alert-circle" size={16} color="#FFFFFF" />
              <AppText style={styles.errorText}>{error}</AppText>
            </AppView>
          )}
          {analyzing && (
            <AppView style={styles.analysisLoadingOverlay}>
              <ActivityIndicator size="large" color="#79D9A5" />
              <AppText style={styles.analyzeText}>{isTagalog ? 'Sinusuri…' : 'Analyzing...'}</AppText>
            </AppView>
          )}
        </AppView>

        <AppView style={styles.analysisBottomControls}>
          <AppView style={styles.analysisStatusCard}>
            <AppText style={styles.analysisStatusText}>
              {analyzing
                ? (isTagalog ? 'Sinusuri ang dahon…' : 'Analyzing leaf…')
                : (isTagalog ? 'Handa nang suriin sa live scan' : 'Ready to analyze live')}
            </AppText>
          </AppView>
          <AppTouchableOpacity
            style={styles.analysisStartButton}
            onPress={permission?.granted ? startRealTimeAnalysis : handlePermissionRequest}
            disabled={analyzing}
          >
            {analyzing
              ? <ActivityIndicator size="small" color="#09251C" />
              : <Feather
                name={permission?.granted ? 'radio' : 'camera'}
                size={20}
                color="#09251C"
              />}
            <AppText style={styles.analysisStartButtonText}>
              {analyzing
                ? (isTagalog ? 'Sinusuri…' : 'Analyzing...')
                : permission?.granted
                  ? (isTagalog ? 'Simulan ang live scan' : 'Start live scan')
                  : (isTagalog ? 'Payagan ang camera' : 'Allow camera')}
            </AppText>
          </AppTouchableOpacity>
          <AppText style={styles.analysisOfflineNotice}>
            {isTagalog
              ? 'Ginagawa ang live scan sa app. Lumipat sa Isang litrato para mag-save.'
              : 'Live scan runs on the app. Switch to Single photo to save results.'}
          </AppText>
        </AppView>
      </AppView>

      {/* Result Confirmation Modal */}
      <Modal
        visible={showResultModal}
        transparent
        animationType="slide"
        onRequestClose={handleCancelResult}
      >
        <AppView style={styles.modalOverlay}>
          <AppView style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              {/* Result Header */}
              <AppView style={[styles.resultModalHeader, {
                backgroundColor: `${diseaseInfo?.color || colors.primary}15`,
              }]}>
                <MaterialCommunityIcons
                  name={diseaseInfo?.iconName || 'leaf'}
                  size={46}
                  color={diseaseInfo?.color || colors.primary}
                  style={styles.resultModalIcon}
                />
                <AppText style={[styles.resultModalTitle, { color: diseaseInfo?.color || colors.primary }]}>
                  {diseaseInfo?.title || 'Analysis Result'}
                </AppText>
                <AppText style={[styles.resultModalConfidence, { color: diseaseInfo?.color || colors.primary }]}>
                  {result?.confidence}% Confidence
                </AppText>
              </AppView>

              {/* Description */}
              <AppText style={styles.resultModalDescription}>
                {diseaseInfo?.description}
              </AppText>

              {/* Recommendations */}
              {diseaseInfo?.actions && (
                <AppView style={styles.resultModalRecommendations}>
                  <AppText style={styles.resultModalRecommendationsTitle}>Recommended Actions</AppText>
                  {diseaseInfo.actions.map((action, idx) => (
                    <AppView key={idx} style={styles.resultModalActionItem}>
                      <MaterialCommunityIcons
                        name="check"
                        size={16}
                        color={diseaseInfo.color}
                        style={styles.resultModalActionCheck}
                      />
                      <AppText style={styles.resultModalActionText}>
                        {action}
                      </AppText>
                    </AppView>
                  ))}
                </AppView>
              )}

              {(() => {
                const advisory = getLeafAdvisory(result?.disease);
                if (!advisory) return null;
                return (
                  <AppView style={[styles.resultModalAdvice, { borderColor: diseaseInfo?.color || colors.primary }]}>
                    <AppView style={styles.resultModalAdviceHeader}>
                      <AppText style={styles.resultModalAdviceTitle}>Advisory Guide</AppText>
                      <AppText style={[styles.resultModalAdviceStatus, { color: diseaseInfo?.color || colors.primary }]}>
                        {advisory.status}
                      </AppText>
                    </AppView>

                    <AppView style={styles.resultModalAdviceSection}>
                      <AppText style={styles.resultModalAdviceLabel}>Description</AppText>
                      <AppText style={styles.resultModalAdviceText}>{advisory.description}</AppText>
                    </AppView>

                    <AppView style={styles.resultModalAdviceSection}>
                      <AppText style={styles.resultModalAdviceLabel}>Common Symptoms</AppText>
                      <AppText style={styles.resultModalAdviceText}>{advisory.commonSymptoms}</AppText>
                    </AppView>

                    <AppView style={styles.resultModalAdviceSection}>
                      <AppText style={styles.resultModalAdviceLabel}>Prevention</AppText>
                      <AppText style={styles.resultModalAdviceText}>{advisory.prevention}</AppText>
                    </AppView>

                    <AppView style={styles.resultModalAdviceSection}>
                      <AppText style={styles.resultModalAdviceLabel}>Treatment</AppText>
                      <AppText style={styles.resultModalAdviceText}>{advisory.treatment}</AppText>
                    </AppView>

                    <AppView style={styles.resultModalAdviceSection}>
                      <AppText style={styles.resultModalAdviceLabel}>Primary Advice</AppText>
                      <AppText style={styles.resultModalAdviceText}>{advisory.primaryAdvice}</AppText>
                    </AppView>

                    <AppView style={styles.resultModalAdviceSection}>
                      <AppText style={styles.resultModalAdviceLabel}>Advanced Pro-Tip</AppText>
                      {advisory.advancedProTips.map((tip, idx) => (
                        <AppView key={idx} style={styles.resultModalAdviceBullet}>
                          <AppView style={[styles.resultModalAdviceDot, { backgroundColor: diseaseInfo?.color || colors.primary }]} />
                          <AppText style={styles.resultModalAdviceText}>{tip}</AppText>
                        </AppView>
                      ))}
                    </AppView>
                  </AppView>
                );
              })()}

              <AppView style={{ height: 20 }} />
            </ScrollView>

            {/* Modal Buttons */}
            <AppView style={styles.resultModalButtons}>
              <AppTouchableOpacity
                style={[styles.resultModalButton, {
                  backgroundColor: `${colors.danger}20`,
                  borderColor: colors.danger,
                  borderWidth: 2
                }]}
                onPress={handleCancelResult}
              >
                <Feather name="x" size={20} color={colors.danger} />
                <AppText style={[styles.resultModalButtonText, { color: colors.danger }]}>Cancel</AppText>
              </AppTouchableOpacity>

                <AppTouchableOpacity
                  style={[styles.resultModalButton, {
                    backgroundColor: colors.primaryLight
                  }]}
                  onPress={handleSaveResult}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Feather name="check" size={20} color="#FFFFFF" />
                  )}
                  <AppText style={[styles.resultModalButtonText, { color: '#FFFFFF' }]}>
                    {saving ? 'Saving...' : 'Save Result'}
                  </AppText>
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
    backgroundColor: '#09251C',
  },
  permissionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  permissionHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  permissionContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  permissionTitle: {
    fontSize: 26,
    fontWeight: '900',
    marginTop: 24,
    marginBottom: 14,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  permissionDescription: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    marginBottom: 32,
    fontWeight: '500',
  },
  featuresList: {
    width: '100%',
    gap: 14,
    marginBottom: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  featureText: {
    fontSize: 15,
    fontWeight: '600',
  },
  platformNote: {
    fontSize: 13,
    marginTop: 28,
    textAlign: 'center',
    fontWeight: '600',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  permissionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  permissionButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  permissionButtonText: {
    fontSize: 17,
    fontWeight: '800',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  centerText: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 15,
    color: '#5A6B63',
    textAlign: 'center',
    fontWeight: '500',
  },
  retryButton: {
    flexDirection: 'row',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  camera: {
    flex: 1,
  },
  frameGuide: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -120 }, { translateY: -120 }],
    width: 240,
    height: 240,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 4,
  },
  cornerTopLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 40,
    height: 40,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    borderTopLeftRadius: 8,
  },
  cornerTopRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 40,
    height: 40,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopColor: '#FFFFFF',
    borderRightColor: '#FFFFFF',
    borderTopRightRadius: 8,
  },
  cornerBottomLeft: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 40,
    height: 40,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomColor: '#FFFFFF',
    borderLeftColor: '#FFFFFF',
    borderBottomLeftRadius: 8,
  },
  cornerBottomRight: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomColor: '#FFFFFF',
    borderRightColor: '#FFFFFF',
    borderBottomRightRadius: 8,
  },
  frameGuideText: {
    color: '#D8E6DF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    position: 'absolute',
    bottom: -40,
    letterSpacing: 0.5,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    zIndex: 10,
    backgroundColor: '#0E3B2EF0',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 5,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  resultOverlay: {
    position: 'absolute',
    top: 90,
    left: 16,
    right: 16,
    backgroundColor: '#000000F0',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderLeftWidth: 6,
    zIndex: 5,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  diseaseLabel: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  confidenceText: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorOverlay: {
    position: 'absolute',
    top: 90,
    left: 12,
    right: 12,
    flexDirection: 'row',
    backgroundColor: '#E2554DF2',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
    zIndex: 5,
    borderLeftWidth: 5,
    borderLeftColor: '#FFFFFF',
    shadowColor: '#E2554D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    bottom: 140,
    left: '50%',
    transform: [{ translateX: -75 }],
    alignItems: 'center',
    gap: 14,
    zIndex: 5,
    backgroundColor: '#000000CC',
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  analyzeText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  controlsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#0E3B2EF0',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  instructionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    fontStyle: 'italic',
    opacity: 0.8,
    marginBottom: 8,
  },
  controlButton: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  controlButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 17,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 24,
    paddingBottom: 20,
    backgroundColor: '#0F1A16',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  resultModalHeader: {
    alignItems: 'center',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  resultModalIcon: {
    marginBottom: 12,
  },
  resultModalTitle: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 10,
    textAlign: 'center',
  },
  resultModalConfidence: {
    fontSize: 16,
    fontWeight: '800',
  },
  resultModalDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'left',
    color: '#9CB3A8',
  },
  resultModalRecommendations: {
    backgroundColor: '#14221C',
    borderRadius: 14,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#1E3027',
  },
  resultModalRecommendationsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F3F7F4',
    marginBottom: 14,
  },
  resultModalActionItem: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  resultModalActionCheck: {
    marginRight: 12,
    marginTop: 2,
  },
  resultModalActionText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
    lineHeight: 20,
    color: '#F3F7F4',
  },
  resultModalAdvice: {
    backgroundColor: '#111F19',
    borderRadius: 14,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#1E3027',
  },
  resultModalAdviceHeader: {
    marginBottom: 12,
  },
  resultModalAdviceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F3F7F4',
    marginBottom: 6,
  },
  resultModalAdviceStatus: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resultModalAdviceSection: {
    marginBottom: 12,
  },
  resultModalAdviceLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#F3F7F4',
    marginBottom: 6,
  },
  resultModalAdviceText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#9CB3A8',
  },
  resultModalAdviceBullet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  resultModalAdviceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  resultModalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  resultModalButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  resultModalButtonText: {
    fontWeight: '800',
    fontSize: 16,
  },
  analysisHeader: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  analysisBackButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  analysisHeaderText: {
    flex: 1,
    marginLeft: 8,
  },
  analysisTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
  },
  analysisSubtitle: {
    color: '#B9D2C4',
    fontSize: 15,
    marginTop: 2,
  },
  analysisSettingsButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: '#0877E8',
    borderWidth: 3,
    borderColor: '#0755B8',
  },
  analysisModePicker: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginVertical: 8,
    padding: 4,
    backgroundColor: '#173A2D',
    borderRadius: 12,
  },
  analysisModeButton: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 9,
  },
  analysisModeButtonSelected: {
    backgroundColor: '#79D9A5',
  },
  analysisModeText: {
    color: '#D8E6DF',
    fontSize: 16,
    fontWeight: '600',
  },
  analysisModeTextSelected: {
    color: '#09251C',
  },
  analysisContent: {
    flex: 1,
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 8,
  },
  analysisLanguageSection: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#173A2D',
  },
  analysisLanguageTitle: {
    color: '#E1EEE6',
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  analysisLanguageOptions: {
    flexDirection: 'row',
    gap: 6,
  },
  analysisLanguageOption: {
    minWidth: 62,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#244B3B',
  },
  analysisLanguageOptionSelected: {
    backgroundColor: '#79D9A5',
  },
  analysisLanguageOptionText: {
    color: '#D8E6DF',
    fontSize: 14,
    fontWeight: '700',
  },
  analysisLanguageOptionTextSelected: {
    color: '#09251C',
  },
  analysisCameraFrame: {
    flex: 1,
    minHeight: 220,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#13251D',
  },
  analysisPermissionPanel: {
    flex: 1,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  analysisPermissionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 8,
  },
  analysisPermissionText: {
    color: '#C4D8CC',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 4,
  },
  analysisPermissionButton: {
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#79D9A5',
  },
  analysisPermissionButtonText: {
    color: '#09251C',
    fontSize: 14,
    fontWeight: '700',
  },
  analysisFrameGuide: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analysisLiveBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 37, 28, 0.84)',
    borderWidth: 1,
    borderColor: '#FF6262',
  },
  analysisLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF6262',
  },
  analysisLiveBadgeText: {
    color: '#FFB2B2',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  analysisResultOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(9, 37, 28, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  analysisErrorOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    backgroundColor: 'rgba(226, 85, 77, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
  },
  analysisLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(9, 37, 28, 0.48)',
  },
  analysisBottomControls: {
    gap: 6,
  },
  analysisStatusCard: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#173A2D',
  },
  analysisStatusText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  analysisStartButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#79D9A5',
  },
  analysisStartButtonText: {
    color: '#09251C',
    fontSize: 18,
    fontWeight: '800',
  },
  analysisOfflineNotice: {
    color: '#AFC4B7',
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
});














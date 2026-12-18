import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { WebView } from 'react-native-webview';
import { Feather } from '@expo/vector-icons';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { useFocusEffect } from '@react-navigation/native';
import { getToken } from '../../utils/helpers';
import prepareBungaModelAssets from '../../../ml/prepareBungaModelAssets';
import {
  getPeppercornHealthBand,
  getPeppercornQualityGrade,
} from '../../../utils/peppercornHealth';
import {
  ensureGuestAnalysisAllowance,
  recordGuestAnalysis,
  validateSelectedDetections,
} from '../../../utils/diseaseAnalysisService';

const BOX_COLORS = ['#42E08C', '#FFD166', '#5CC8FF', '#FF7A7A'];
const PEPPERCORN_CLASS_NAMES = [
  '0-A',
  '0-B',
  '0-C',
  '100-A',
  '100-B',
  '100-C',
  '20-A',
  '20-B',
  '20-C',
  '40-A',
  '40-B',
  '40-C',
  '60-A',
  '60-B',
  '60-C',
];
const MAX_ANALYSIS_IMAGE_DIMENSION = 1024;
const ANALYSIS_IMAGE_COMPRESSION = 0.7;
const LANGUAGE_PREFERENCE_KEY = 'pipersmart:bunga-analysis-language';

const COPY = {
  en: {
    title: 'Peppercorn analysis',
    subtitle: 'Take a photo to check your peppercorns.',
    liveSubtitle: 'Point the camera to scan peppercorns live.',
    photoMode: 'Single photo',
    liveMode: 'Live scan',
    language: 'Language',
    english: 'English',
    filipino: 'Filipino',
    guideTitle: 'Center the peppercorn spike',
    guideText: 'Keep the whole spike in view and hold your phone steady.',
    cameraNeeded: 'Camera access is needed',
    cameraHelp: 'Allow camera access to take a peppercorn photo.',
    allowCamera: 'Allow camera',
    openSettings: 'Open settings',
    modelLoading: 'Preparing offline analysis…',
    modelReady: 'Ready to analyze on this phone',
    modelLoadFailed: 'Offline bunga and variety analysis could not be prepared.',
    analysisFailed: 'Analysis could not be completed.',
    captureAnalyze: 'Take photo and analyze',
    startLiveScan: 'Start live scan',
    stopLiveScan: 'Stop live scan',
    analyzing: 'Analyzing on this phone…',
    liveScanning: 'Scanning live on this phone…',
    liveWaiting: 'Point at peppercorns to scan…',
    liveBadge: 'LIVE',
    results: 'Results',
    detectedCount: 'Peppercorns detected',
    classBreakdown: 'Detections by class',
    noDetections: 'No peppercorn was found. Try another photo.',
    class: 'Class',
    qualityGrade: 'Sorting grade (guide)',
    qualityGrades: {
      Premium: 'Premium',
      Standard: 'Standard',
      Commercial: 'Commercial',
    },
    qualityGuideNote: 'Suggested sort: Premium for 80/100-A; Standard for 60-A/B or 80/100-B; otherwise Commercial.',
    healthRating: 'Health rating (guide)',
    healthGrades: {
      A: 'Good',
      B: 'Fair',
      C: 'Poor',
    },
    healthGuideNote: 'Suggested range for this class; this is not an individually measured health score.',
    variety: 'Variety',
    varietyNotDetected: 'Not identified',
    peppercorn: 'Peppercorn',
    confidence: 'Confidence',
    adviceTitle: 'Advice',
    saveAll: 'Save all',
    saveSelected: 'Save selected',
    chooseDetections: 'Choose detections',
    selectAll: 'Select all',
    clearAll: 'Clear selection',
    takeAnother: 'Take another photo',
    saving: 'Saving {count} detections…',
    saved: 'Saved {count} detections.',
    saveFailed: 'Could not save results. Check your connection and try again.',
    saveLoginTitle: 'Login required',
    saveLoginBody: 'Log in to save analysis results to your history.',
    notNow: 'Not now',
    login: 'Log in',
    createAccount: 'Create account',
    needPhoto: 'Take a photo before saving results.',
    selectOne: 'Select at least one peppercorn to save.',
    saveLimit: 'You can save up to 100 detections at a time.',
    invalidSelection: 'Some detections could not be saved. Please analyze the photo again.',
    detailsTitle: 'Peppercorn details',
    close: 'Close',
    reviewTitle: 'Choose what to save',
    reviewHelp: 'Tap detections to select or clear them.',
    done: 'Done',
    savedLabel: 'Saved',
    advice: 'Use this result as a guide. Check the peppercorn yourself before sorting.',
    disclaimer: 'Model estimates are not direct measurements. Check the peppercorn yourself before making decisions.',
    offlineSave: 'Analysis runs on this phone. Internet is needed only to save results.',
    offlineLive: 'Live scan runs on this phone. Switch to Single photo to save results.',
    languagePreferenceError: 'The language choice could not be remembered on this device.',
  },
  fil: {
    title: 'Pagsusuri ng bunga ng paminta',
    subtitle: 'Kuhanan ng litrato ang bungang nais suriin.',
    liveSubtitle: 'Itutok ang camera para live na suriin ang paminta.',
    photoMode: 'Isang litrato',
    liveMode: 'Live scan',
    language: 'Wika',
    english: 'English',
    filipino: 'Filipino',
    guideTitle: 'Igitna ang bunga ng paminta',
    guideText: 'Isama sa kuha ang buong kumpol at panatilihing hindi gumagalaw ang telepono.',
    cameraNeeded: 'Kailangan ang pahintulot sa camera',
    cameraHelp: 'Payagan ang camera para makakuha ng litrato ng bunga ng paminta.',
    allowCamera: 'Payagan ang camera',
    openSettings: 'Buksan ang settings',
    modelLoading: 'Inihahanda ang offline na pagsusuri…',
    modelReady: 'Handa nang magsuri sa teleponong ito',
    modelLoadFailed: 'Hindi naihanda ang offline na pagsusuri ng bunga at barayti.',
    analysisFailed: 'Hindi nakumpleto ang pagsusuri.',
    captureAnalyze: 'Kuhanan at suriin',
    startLiveScan: 'Simulan ang live scan',
    stopLiveScan: 'Itigil ang live scan',
    analyzing: 'Sinusuri sa teleponong ito…',
    liveScanning: 'Sinusuri nang live sa teleponong ito…',
    liveWaiting: 'Itutok sa bunga ng paminta…',
    liveBadge: 'LIVE',
    results: 'Mga resulta',
    detectedCount: 'Mga bungang nakita',
    classBreakdown: 'Mga nakita sa bawat klase',
    noDetections: 'Walang nakitang bunga. Subukan ang ibang litrato.',
    class: 'Klase',
    qualityGrade: 'Marka sa pag-uuri (gabay)',
    qualityGrades: {
      Premium: 'Premium',
      Standard: 'Standard',
      Commercial: 'Pangkomersyo',
    },
    qualityGuideNote: 'Iminungkahing pag-uuri: Premium para sa 80/100-A; Standard para sa 60-A/B o 80/100-B; Commercial para sa iba.',
    healthRating: 'Antas ng kalusugan (gabay)',
    healthGrades: {
      A: 'Mabuti',
      B: 'Katamtaman',
      C: 'Mababa',
    },
    healthGuideNote: 'Iminungkahing saklaw para sa klaseng ito; hindi ito aktuwal na sukat ng kalusugan.',
    variety: 'Barayti',
    varietyNotDetected: 'Hindi natukoy',
    peppercorn: 'Bunga',
    confidence: 'Kumpiyansa',
    adviceTitle: 'Payo',
    saveAll: 'I-save lahat',
    saveSelected: 'I-save ang napili',
    chooseDetections: 'Pumili ng mga bunga',
    selectAll: 'Piliin lahat',
    clearAll: 'Alisin ang pagpili',
    takeAnother: 'Kumuha ng ibang litrato',
    saving: 'Sine-save ang {count} resulta…',
    saved: 'Nai-save ang {count} resulta.',
    saveFailed: 'Hindi ma-save ang mga resulta. Suriin ang internet at subukan muli.',
    saveLoginTitle: 'Kailangan mag-log in',
    saveLoginBody: 'Mag-log in para mai-save ang resulta sa iyong history.',
    notNow: 'Mamaya na',
    login: 'Mag-log in',
    createAccount: 'Gumawa ng account',
    needPhoto: 'Kumuha muna ng litrato bago mag-save.',
    selectOne: 'Pumili ng kahit isang bunga na ise-save.',
    saveLimit: 'Hanggang 100 resulta lang ang maaaring i-save sa isang beses.',
    invalidSelection: 'May resultang hindi ma-save. Suriin muli ang litrato.',
    detailsTitle: 'Detalye ng bunga',
    close: 'Isara',
    reviewTitle: 'Piliin ang ise-save',
    reviewHelp: 'Pindutin ang bunga para piliin o alisin ito.',
    done: 'Tapos na',
    savedLabel: 'Nai-save',
    advice: 'Gabay lamang ang resultang ito. Suriin pa rin ang bunga bago ito uriin.',
    disclaimer: 'Tinataya lamang ng modelo ang resulta. Suriin mismo ang bunga bago magpasya.',
    offlineSave: 'Sa teleponong ito ginagawa ang pagsusuri. Kailangan lang ng internet para mag-save.',
    offlineLive: 'Sa teleponong ito ginagawa ang live scan. Lumipat sa Isang litrato para mag-save.',
    languagePreferenceError: 'Hindi naalala ng device ang napiling wika.',
  },
};

const getDetectionDetails = (detection) => ({
  label: String(detection?.class || '').trim() || 'Unknown',
  healthBand: getPeppercornHealthBand(detection?.class),
  qualityGrade: getPeppercornQualityGrade(detection?.class),
});

const DetectionBoxes = ({
  detections,
  imageSize,
  frameSize,
  interactive = false,
  classOnly = false,
  onDetectionPress,
}) => {
  if (!detections.length || !imageSize || !frameSize.width || !frameSize.height) {
    return null;
  }

  const [imageWidth, imageHeight] = imageSize;
  if (!imageWidth || !imageHeight) return null;

  const scale = Math.max(frameSize.width / imageWidth, frameSize.height / imageHeight);
  const offsetX = (frameSize.width - imageWidth * scale) / 2;
  const offsetY = (frameSize.height - imageHeight * scale) / 2;
  const labelFontSize = 15;
  const labelHeight = 29;

  return (
    <AppView pointerEvents={interactive ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
      <Svg width={frameSize.width} height={frameSize.height}>
        {detections.map((detection, index) => {
          if (!detection || !Array.isArray(detection.bbox) || detection.bbox.length !== 4) return null;
          const [x1, y1, x2, y2] = detection.bbox.map(Number);
          if (![x1, y1, x2, y2].every(Number.isFinite) || x2 <= x1 || y2 <= y1) return null;

          const left = Math.max(0, x1) * scale + offsetX;
          const top = Math.max(0, y1) * scale + offsetY;
          const right = Math.min(imageWidth, x2) * scale + offsetX;
          const bottom = Math.min(imageHeight, y2) * scale + offsetY;
          const x = Math.max(0, left);
          const y = Math.max(0, top);
          const boxRight = Math.min(frameSize.width, right);
          const boxBottom = Math.min(frameSize.height, bottom);
          const width = boxRight - x;
          const height = boxBottom - y;
          if (width <= 0 || height <= 0) return null;
          const color = BOX_COLORS[index % BOX_COLORS.length];
          const details = getDetectionDetails(detection);
          const label = classOnly
            ? details.label
            : `${detection.class || 'Bunga'} ${Math.round(Number(detection.confidence) || 0)}%`;
          const labelWidth = Math.min(
            frameSize.width,
            Math.max(68, Math.min(240, Math.round(label.length * 8.75 + 16))),
          );
          const labelX = Math.max(0, Math.min(x, frameSize.width - labelWidth));
          const labelY = y >= labelHeight + 2
            ? y - (labelHeight + 2)
            : Math.min(frameSize.height - labelHeight, boxBottom);
          const selectDetection = interactive ? () => onDetectionPress(detection, index) : undefined;

          return (
            <React.Fragment key={`${detection.class}-${index}`}>
              <Rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill={interactive ? 'rgba(0,0,0,0.01)' : 'none'}
                stroke={color}
                strokeWidth={3}
                onPress={selectDetection}
                accessibilityRole={interactive ? 'button' : undefined}
                accessibilityLabel={interactive ? `Show details for ${details.label}` : undefined}
              />
              <Rect
                x={labelX}
                y={labelY}
                width={labelWidth}
                height={labelHeight}
                fill={color}
                rx={4}
                onPress={selectDetection}
                accessibilityRole={interactive ? 'button' : undefined}
                accessibilityLabel={interactive ? `Show details for ${details.label}` : undefined}
              />
              <SvgText
                x={labelX + 7}
                y={labelY + Math.round(labelHeight * 0.7)}
                fill="#062417"
                fontSize={labelFontSize}
                fontWeight="700"
                onPress={selectDetection}
              >
                {label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </AppView>
  );
};

export default function BoundingBoxScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState('photo');
  const [isRunning, setIsRunning] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [detections, setDetections] = useState([]);
  const [imageSize, setImageSize] = useState(null);
  const [error, setError] = useState('');
  const [cameraSize, setCameraSize] = useState({ width: 0, height: 0 });
  const [lastScan, setLastScan] = useState(null);
  const [scanDuration, setScanDuration] = useState(null);
  const [requestStatus, setRequestStatus] = useState('');
  const [requestId, setRequestId] = useState('');
  const [capturedImageUri, setCapturedImageUri] = useState(null);
  const [selectedDetection, setSelectedDetection] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedDetectionIndexes, setSelectedDetectionIndexes] = useState([]);
  const [savedDetectionIndexes, setSavedDetectionIndexes] = useState([]);
  const [selectionStatus, setSelectionStatus] = useState('');
  const [savingSelections, setSavingSelections] = useState(false);
  const [localAssets, setLocalAssets] = useState(null);
  const [localModelReady, setLocalModelReady] = useState(false);
  const [localModelError, setLocalModelError] = useState('');
  const [language, setLanguage] = useState('en');
  const [languagePreferenceError, setLanguagePreferenceError] = useState(false);
  const cameraRef = useRef(null);
  const webViewRef = useRef(null);
  const pendingInferenceRef = useRef(null);
  const activeRef = useRef(false);
  const busyRef = useRef(false);
  const mountedRef = useRef(false);
  const nextScanRef = useRef(null);
  const capturedImageUriRef = useRef(null);
  const { height: screenHeight } = useWindowDimensions();
  const compactPhotoLayout = screenHeight < 740;
  const photoCameraMinHeight = detections.length > 0
    ? Math.max(200, Math.round(screenHeight * 0.3))
    : Math.max(260, Math.round(screenHeight * 0.44));
  const copy = COPY[language];
  const localizedDetails = (detection) => {
    const details = getDetectionDetails(detection);
    return {
      ...details,
      displayHealthBand: details.healthBand
        ? `${copy.healthGrades[details.healthBand.grade]} (${details.healthBand.minimum}–${details.healthBand.maximum}%)`
        : null,
      displayQualityGrade: details.qualityGrade
        ? copy.qualityGrades[details.qualityGrade]
        : null,
      displayAdvice: copy.advice,
    };
  };
  const classCounts = detections.reduce((counts, detection) => {
    const className = getDetectionDetails(detection).label;
    counts[className] = (counts[className] || 0) + 1;
    return counts;
  }, {});
  const classCountEntries = Object.entries(classCounts).sort(([left], [right]) => (
    PEPPERCORN_CLASS_NAMES.indexOf(left) - PEPPERCORN_CLASS_NAMES.indexOf(right)
  ));
  const allDetectionsSaved = detections.length > 0
    && detections.every((_, index) => savedDetectionIndexes.includes(index));

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(LANGUAGE_PREFERENCE_KEY)
      .then((storedLanguage) => {
        if (!active) return;
        if (storedLanguage === 'en' || storedLanguage === 'fil') {
          setLanguage(storedLanguage);
        } else if (storedLanguage) {
          console.warn('Ignoring an unsupported saved peppercorn analysis language.');
          setLanguagePreferenceError(true);
        }
      })
      .catch((storageError) => {
        if (!active) return;
        console.error('Could not read the saved peppercorn analysis language:', storageError);
        setLanguagePreferenceError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectLanguage = async (nextLanguage) => {
    setLanguage(nextLanguage);
    setLanguagePreferenceError(false);
    try {
      await AsyncStorage.setItem(LANGUAGE_PREFERENCE_KEY, nextLanguage);
    } catch (storageError) {
      console.error('Could not save the peppercorn analysis language:', storageError);
      setLanguagePreferenceError(true);
    }
  };

  useEffect(() => {
    let active = true;
    setRequestStatus('Preparing the local bunga and variety models…');
    prepareBungaModelAssets()
      .then((preparedAssets) => {
        if (active) setLocalAssets(preparedAssets);
      })
      .catch((prepareError) => {
        if (!active) return;
        setLocalModelError(prepareError.message || 'Could not prepare the local analysis models.');
        setRequestStatus('Local analysis models could not be prepared.');
      });

    return () => {
      active = false;
    };
  }, []);

  const runLocalInference = useCallback((scanRequestId, imageBase64) => {
    if (!localModelReady || !webViewRef.current) {
      return Promise.reject(new Error('The local analysis models are not ready.'));
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (pendingInferenceRef.current?.requestId === scanRequestId) {
          pendingInferenceRef.current = null;
        }
        reject(new Error('Local bunga analysis timed out.'));
      }, 120000);
      const finish = (callback, value) => {
        clearTimeout(timeout);
        if (pendingInferenceRef.current?.requestId === scanRequestId) {
          pendingInferenceRef.current = null;
        }
        callback(value);
      };

      pendingInferenceRef.current = {
        requestId: scanRequestId,
        resolve: (result) => finish(resolve, result),
        reject: (analysisError) => finish(reject, analysisError),
      };
      try {
        webViewRef.current.injectJavaScript(
          `window.runBungaPrediction(${JSON.stringify(scanRequestId)},${JSON.stringify(imageBase64)});true;`,
        );
      } catch (inferenceError) {
        pendingInferenceRef.current.reject(inferenceError);
      }
    });
  }, [localModelReady]);

  const handleLocalModelMessage = useCallback((event) => {
    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch (parseError) {
      setLocalModelReady(false);
      setLocalModelError(`Invalid response from local ML runtime: ${parseError.message}`);
      pendingInferenceRef.current?.reject(parseError);
      return;
    }

    if (message.type === 'ready') {
      setLocalModelReady(true);
      setLocalModelError('');
      setRequestStatus('Local models ready • predictions run on this device.');
      return;
    }

    if (message.type === 'error') {
      const pending = pendingInferenceRef.current;
      if (message.requestId && pending?.requestId === message.requestId) {
        pending.reject(new Error(message.error || 'Local bunga analysis failed.'));
        return;
      }
      setLocalModelReady(false);
      setLocalModelError(message.error || 'The local analysis models failed to load.');
      setRequestStatus('Local analysis models failed to load.');
      pending?.reject(new Error(message.error || 'The local analysis models failed to load.'));
      return;
    }

    if (message.type === 'result') {
      const pending = pendingInferenceRef.current;
      if (pending?.requestId === message.requestId) {
        pending.resolve(message.result);
      }
    }
  }, []);

  const analyzeFrame = useCallback(async (continuous = false) => {
    if (busyRef.current) return;
    if (!cameraRef.current) {
      setRequestStatus('Camera is not ready.');
      return;
    }
    if (!localModelReady || !webViewRef.current) {
      setRequestStatus('Waiting for the local analysis models to load.');
      return;
    }
    busyRef.current = true;
    setAnalyzing(true);
    setError('');
    setRequestStatus('Capturing frame…');
    const scanRequestId = `bbox_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setRequestId(scanRequestId);
    if (!continuous) {
      setDetections([]);
      setSelectedDetectionIndexes([]);
      setSavedDetectionIndexes([]);
      setSelectedDetection(null);
      setReviewOpen(false);
      setSelectionStatus('');
      setImageSize(null);
      setLastScan(null);
      setScanDuration(null);
    }
    const startedAt = Date.now();
    let temporaryPhotoUri = null;
    let temporaryOptimizedUri = null;
    let resultReceived = false;
    let token = null;

    try {
      token = await getToken();
      if (!token && !(await ensureGuestAnalysisAllowance(navigation))) {
        if (continuous) {
          activeRef.current = false;
          setIsRunning(false);
        }
        setRequestStatus('Log in to continue analyzing.');
        return;
      }

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        exif: false,
      });
      if (!photo?.uri) throw new Error('The camera could not capture an image.');
      temporaryPhotoUri = photo.uri;
      if (continuous && !activeRef.current) return;
      setRequestStatus('Optimizing captured image…');
      const optimizationStartedAt = Date.now();
      const optimizedImage = await ImageManipulator.manipulate(photo.uri, {
        maxWidth: MAX_ANALYSIS_IMAGE_DIMENSION,
        maxHeight: MAX_ANALYSIS_IMAGE_DIMENSION,
      })
        .renderAsync()
        .then((image) => image.saveAsync({
          compress: ANALYSIS_IMAGE_COMPRESSION,
          format: SaveFormat.JPEG,
        }));
      temporaryOptimizedUri = optimizedImage.uri;
      console.log(
        `[${scanRequestId}] Optimized local inference image in ${Date.now() - optimizationStartedAt}ms: ` +
        `${photo.width}x${photo.height} -> ${optimizedImage.width}x${optimizedImage.height}`
      );
      if (continuous && !activeRef.current) return;
      setRequestStatus('Running local bunga and variety models…');

      if (!continuous) {
        const previousImageUri = capturedImageUriRef.current;
        capturedImageUriRef.current = photo.uri;
        setCapturedImageUri(photo.uri);
        temporaryPhotoUri = null;
        if (previousImageUri && previousImageUri !== photo.uri) {
          FileSystem.deleteAsync(previousImageUri, { idempotent: true }).catch((cleanupError) => {
            console.warn('Could not delete the previous camera test image:', cleanupError.message);
          });
        }
      }

      const imageBase64 = await FileSystem.readAsStringAsync(optimizedImage.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      if (continuous && !activeRef.current) return;
      const data = await runLocalInference(scanRequestId, imageBase64);
      if (!mountedRef.current) return;
      if (!Array.isArray(data.bunga_detections)) {
        throw new Error('The local model did not return detection results.');
      }

      if (!token && data.success) {
        await recordGuestAnalysis();
      }

      resultReceived = true;
      setRequestId(scanRequestId);
      setRequestStatus('Local inference complete • no network used.');
      const nextDetections = data.bunga_detections;
      console.log(`[${scanRequestId}] Local analysis completed (${nextDetections.length} detections).`);
      setSelectedDetectionIndexes(nextDetections.map((_, index) => index));
      setSavedDetectionIndexes([]);
      setSelectionStatus('');
      setDetections(nextDetections);
      setImageSize(data.image_size || null);
      setLastScan(nextDetections.length
        ? `${nextDetections.length} peppercorns detected`
        : 'No peppercorn detected in this frame');
      setScanDuration(Date.now() - startedAt);
      if (data.error && !nextDetections.length && !/no black pepper bunga detected/i.test(data.error)) {
        setError(data.error);
        if (continuous) {
          activeRef.current = false;
          setIsRunning(false);
        }
      }
    } catch (scanError) {
      if (!mountedRef.current) return;
      if (continuous) {
        activeRef.current = false;
        setIsRunning(false);
      }
      setDetections([]);
      setSelectedDetectionIndexes([]);
      setSavedDetectionIndexes([]);
      setSelectionStatus('');
      setLastScan(null);
      setRequestStatus(`Local analysis failed • ${scanRequestId}`);
      console.error(`[${scanRequestId}] Local bounding-box analysis failed:`, scanError.message);
      setError(scanError.message || 'Local analysis failed.');
    } finally {
      if (temporaryPhotoUri) {
        FileSystem.deleteAsync(temporaryPhotoUri, { idempotent: true }).catch((cleanupError) => {
          console.warn('Could not delete a temporary camera frame:', cleanupError.message);
        });
      }
      if (temporaryOptimizedUri) {
        FileSystem.deleteAsync(temporaryOptimizedUri, { idempotent: true }).catch((cleanupError) => {
          console.warn('Could not delete an optimized camera image:', cleanupError.message);
        });
      }
      busyRef.current = false;
      if (mountedRef.current) setAnalyzing(false);

      if (continuous && resultReceived && activeRef.current && mountedRef.current) {
        nextScanRef.current = setTimeout(() => {
          nextScanRef.current = null;
          analyzeFrame(true);
        }, 500);
      }
    }
  }, [localModelReady, navigation, runLocalInference]);

  const stopLiveScan = useCallback(() => {
    activeRef.current = false;
    setIsRunning(false);
    if (nextScanRef.current) {
      clearTimeout(nextScanRef.current);
      nextScanRef.current = null;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
        activeRef.current = false;
        setIsRunning(false);
        pendingInferenceRef.current?.reject(new Error('Local analysis was interrupted.'));
        if (nextScanRef.current) clearTimeout(nextScanRef.current);
        if (capturedImageUriRef.current) {
          FileSystem.deleteAsync(capturedImageUriRef.current, { idempotent: true }).catch((cleanupError) => {
            console.warn('Could not delete the captured test image:', cleanupError.message);
          });
          capturedImageUriRef.current = null;
          setCapturedImageUri(null);
        }
      };
    }, [])
  );

  useEffect(() => () => {
    activeRef.current = false;
    if (nextScanRef.current) clearTimeout(nextScanRef.current);
  }, []);

  const startLiveScan = () => {
    if (busyRef.current) return;
    activeRef.current = true;
    setIsRunning(true);
    setDetections([]);
    setSelectedDetectionIndexes([]);
    setSavedDetectionIndexes([]);
    setSelectedDetection(null);
    setSelectionStatus('');
    setScanDuration(null);
    if (capturedImageUriRef.current) {
      FileSystem.deleteAsync(capturedImageUriRef.current, { idempotent: true }).catch((cleanupError) => {
        console.warn('Could not delete the previous camera test image:', cleanupError.message);
      });
      capturedImageUriRef.current = null;
      setCapturedImageUri(null);
    }
    setLastScan(null);
    setError('');
    setRequestStatus('Waiting for first local result…');
    setRequestId('');
    analyzeFrame(true);
  };

  const handleModeChange = (nextMode) => {
    if (mode === nextMode || isRunning || analyzing) return;
    setMode(nextMode);
    setDetections([]);
    setSelectedDetectionIndexes([]);
    setSavedDetectionIndexes([]);
    setImageSize(null);
    setScanDuration(null);
    if (capturedImageUriRef.current) {
      FileSystem.deleteAsync(capturedImageUriRef.current, { idempotent: true }).catch((cleanupError) => {
        console.warn('Could not delete the previous camera test image:', cleanupError.message);
      });
      capturedImageUriRef.current = null;
    }
    setCapturedImageUri(null);
    setLastScan(null);
    setError('');
    setRequestStatus('');
    setRequestId('');
    setSelectedDetection(null);
    setReviewOpen(false);
    setSelectionStatus('');
  };

  const requestCamera = async () => {
    if (permission?.canAskAgain === false) {
      Linking.openSettings();
      return;
    }
    await requestPermission();
  };

  const toggleDetectionSelection = (index) => {
    if (savingSelections || savedDetectionIndexes.includes(index)) return;
    setSelectedDetectionIndexes((current) => (
      current.includes(index)
        ? current.filter((selectedIndex) => selectedIndex !== index)
        : [...current, index]
    ));
  };
  const saveSelectedDetections = async (requestedIndexes = selectedDetectionIndexes) => {
    if (savingSelections) return;
    const token = await getToken();
    if (!token) {
      Alert.alert(
        copy.saveLoginTitle,
        copy.saveLoginBody,
        [
          { text: copy.notNow, style: 'cancel' },
          { text: copy.login, onPress: () => navigation.navigate('Login') },
          {
            text: copy.createAccount,
            onPress: () => navigation.navigate('Register', { role: 'farmer' }),
          },
        ]
      );
      return;
    }

    if (!capturedImageUriRef.current) {
      setSelectionStatus(copy.needPhoto);
      return;
    }

    const indexesToSave = requestedIndexes.filter(
      (index) => !savedDetectionIndexes.includes(index)
    );
    if (!indexesToSave.length) {
      setSelectionStatus(copy.selectOne);
      return;
    }

    const selectedDetections = indexesToSave.map((index) => detections[index]);
    const validationError = validateSelectedDetections(selectedDetections);
    if (validationError) {
      setSelectionStatus(validationError === 'Select at least one detection.'
        ? copy.selectOne
        : validationError.startsWith('Select no more than')
          ? copy.saveLimit
          : copy.invalidSelection);
      return;
    }

    const scanRequestId = `bbox_save_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setSavingSelections(true);
    setSelectionStatus(copy.saving.replace('{count}', String(indexesToSave.length)));

    try {
      const formData = new FormData();
      formData.append('image', {
        uri: capturedImageUriRef.current,
        type: 'image/jpeg',
        name: `bunga_selection_${Date.now()}.jpg`,
      });
      formData.append('selectedDetections', JSON.stringify(selectedDetections));
      formData.append('processingTime', String(scanDuration || 0));

      const response = await axios.post(
        `${BACKEND_URL}/api/v1/predict/bunga-save-selected`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
            'X-Request-ID': scanRequestId,
          },
          timeout: 120000,
        }
      );

      const data = response.data || {};
      if (!data.success || data.savedCount !== indexesToSave.length) {
        throw new Error(data.error || 'Backend did not confirm saving every selected bunga.');
      }

      setSavedDetectionIndexes((current) => [...new Set([...current, ...indexesToSave])]);
      setSelectionStatus(copy.saved.replace('{count}', String(data.savedCount)));
      setReviewOpen(false);
    } catch (saveError) {
      const message = saveError.response?.data?.error || saveError.message || 'Could not save selected bunga.';
      console.error(`[${scanRequestId}] Failed to save selected detections:`, message);
      setSelectionStatus(`${copy.saveFailed} ${message}`);
    } finally {
      setSavingSelections(false);
    }
  };
  const saveAllDetections = () => saveSelectedDetections(detections.map((_, index) => index));
  const allSelectableDetectionsSelected = detections.every((_, index) => (
    savedDetectionIndexes.includes(index) || selectedDetectionIndexes.includes(index)
  ));
  const toggleSelectAllDetections = () => {
    const unsavedIndexes = detections
      .map((_, index) => index)
      .filter((index) => !savedDetectionIndexes.includes(index));
    setSelectedDetectionIndexes((current) => (
      allSelectableDetectionsSelected
        ? current.filter((index) => savedDetectionIndexes.includes(index))
        : [...new Set([...current, ...unsavedIndexes])]
    ));
  };
  const handleRetakePhoto = () => {
    if (capturedImageUriRef.current) {
      FileSystem.deleteAsync(capturedImageUriRef.current, { idempotent: true }).catch((cleanupError) => {
        console.warn('Could not delete the previous camera test image:', cleanupError.message);
      });
      capturedImageUriRef.current = null;
    }

    setCapturedImageUri(null);
    setDetections([]);
    setSelectedDetectionIndexes([]);
    setSavedDetectionIndexes([]);
    setSelectedDetection(null);
    setReviewOpen(false);
    setImageSize(null);
    setLastScan(null);
    setScanDuration(null);
    setError('');
    setRequestStatus('');
    setRequestId('');
    setSelectionStatus('');
  };

  const modePicker = (
    <AppView style={[styles.modePicker, compactPhotoLayout && styles.compactModePicker]}>
      <AppTouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ selected: mode === 'photo' }}
        onPress={() => handleModeChange('photo')}
        style={[styles.modeButton, mode === 'photo' && styles.modeButtonSelected]}
      >
        <Feather name="camera" size={16} color={mode === 'photo' ? '#09251C' : '#D8E6DF'} />
        <AppText style={[styles.modeText, mode === 'photo' && styles.modeTextSelected]}>
          {copy.photoMode}
        </AppText>
      </AppTouchableOpacity>
      <AppTouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ selected: mode === 'live' }}
        onPress={() => handleModeChange('live')}
        style={[styles.modeButton, mode === 'live' && styles.modeButtonSelected]}
      >
        <Feather name="radio" size={16} color={mode === 'live' ? '#09251C' : '#D8E6DF'} />
        <AppText style={[styles.modeText, mode === 'live' && styles.modeTextSelected]}>
          {copy.liveMode}
        </AppText>
      </AppTouchableOpacity>
    </AppView>
  );

  const statusText = localModelError
    ? copy.modelLoadFailed
    : error
      ? copy.analysisFailed
      : !localModelReady
        ? copy.modelLoading
        : mode === 'live'
          ? (isRunning
            ? (detections.length > 0 ? copy.liveScanning : copy.liveWaiting)
            : (scanDuration !== null && detections.length === 0 ? copy.noDetections : copy.modelReady))
          : (analyzing
            ? copy.analyzing
            : (capturedImageUri && detections.length === 0 ? copy.noDetections : copy.modelReady));

  const analysisContent = (
    <ScrollView
      style={styles.photoScrollView}
      contentContainerStyle={styles.photoScrollContent}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      <AppView style={[styles.photoContent, compactPhotoLayout && styles.compactPhotoContent]}>
        <AppView style={styles.photoTopControls}>
          <AppView style={styles.languageSection}>
            <AppText style={styles.languageTitle}>{copy.language}</AppText>
            <AppView style={styles.languageOptions}>
              {[
                { value: 'en', label: copy.english },
                { value: 'fil', label: copy.filipino },
              ].map(({ value, label }) => (
                <AppTouchableOpacity
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: language === value }}
                  onPress={() => selectLanguage(value)}
                  style={[styles.languageOption, language === value && styles.languageOptionSelected]}
                >
                  <AppText style={[styles.languageOptionText, language === value && styles.languageOptionTextSelected]}>
                    {label}
                  </AppText>
                </AppTouchableOpacity>
              ))}
            </AppView>
          </AppView>
          {languagePreferenceError && (
            <AppText style={styles.languageError}>{copy.languagePreferenceError}</AppText>
          )}
        </AppView>

        <AppView
          style={[
            styles.cameraFrame,
            styles.photoCameraFrame,
            { minHeight: photoCameraMinHeight },
          ]}
          onLayout={(event) => {
            const { width: frameWidth, height: frameHeight } = event.nativeEvent.layout;
            setCameraSize({ width: frameWidth, height: frameHeight });
          }}
        >
          {permission?.granted ? (
            <>
              <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
              {mode === 'photo' && capturedImageUri && (
                <Image
                  source={{ uri: capturedImageUri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              )}
              <DetectionBoxes
                detections={detections}
                imageSize={imageSize}
                frameSize={cameraSize}
                interactive
                onDetectionPress={(detection, index) => setSelectedDetection({ detection, index })}
              />
              {!detections.length && !(mode === 'photo' && capturedImageUri) && (
                <>
                  <AppView pointerEvents="none" style={styles.targetGuide}>
                    <AppView style={styles.guideCornerTopLeft} />
                    <AppView style={styles.guideCornerTopRight} />
                    <AppView style={styles.guideCornerBottomLeft} />
                    <AppView style={styles.guideCornerBottomRight} />
                  </AppView>
                  <AppView pointerEvents="none" style={styles.photoInstructionsOverlay}>
                    <AppText style={styles.photoInstructionsTitle}>{copy.guideTitle}</AppText>
                    <AppText style={styles.photoInstructionsText}>{copy.guideText}</AppText>
                  </AppView>
                </>
              )}
              {mode === 'live' && isRunning && (
                <AppView pointerEvents="none" style={styles.liveBadge}>
                  <AppView style={styles.liveDot} />
                  <AppText style={styles.liveBadgeText}>{copy.liveBadge}</AppText>
                </AppView>
              )}
              {mode === 'photo' && analyzing && (
                <AppView style={styles.analyzingBadge}>
                  <ActivityIndicator size="small" color="#09251C" />
                  <AppText style={styles.analyzingText}>{copy.analyzing}</AppText>
                </AppView>
              )}
            </>
          ) : (
            <AppView style={styles.photoPermissionPanel}>
              <Feather name="camera" size={30} color="#79D9A5" />
              <AppText style={styles.photoPermissionTitle}>{copy.cameraNeeded}</AppText>
              <AppText style={styles.photoPermissionText}>{copy.cameraHelp}</AppText>
              <AppTouchableOpacity
                style={[styles.allowButton, styles.photoAllowButton]}
                onPress={requestCamera}
              >
                <AppText style={styles.photoAllowButtonText}>
                  {permission?.canAskAgain === false ? copy.openSettings : copy.allowCamera}
                </AppText>
              </AppTouchableOpacity>
            </AppView>
          )}
        </AppView>

        <AppView style={styles.photoBottomControls}>
          <AppView style={styles.photoStatusCard}>
            <AppText style={styles.photoStatusTitle}>{statusText}</AppText>
            {(localModelError || error) && (
              <AppText numberOfLines={3} style={styles.photoErrorDetail}>
                {localModelError || error}
              </AppText>
            )}
          </AppView>

          {detections.length > 0 && (
            <AppView style={styles.photoResults}>
              <AppView style={styles.photoResultsHeader}>
                <AppText style={styles.photoSectionTitle}>{copy.results}</AppText>
                <AppText style={styles.photoCountText}>
                  {detections.length} {copy.detectedCount}
                </AppText>
              </AppView>
              <AppView>
                <AppText style={styles.classBreakdownTitle}>{copy.classBreakdown}</AppText>
                <AppView style={styles.classCounts}>
                  {classCountEntries.map(([className, count]) => (
                    <AppView key={className} style={styles.classCountItem}>
                      <AppText style={styles.classCountValue}>{count}</AppText>
                      <AppText style={styles.classCountLabel}>{className}</AppText>
                    </AppView>
                  ))}
                </AppView>
              </AppView>
              {detections[0] && (() => {
                const details = localizedDetails(detections[0]);
                const confidence = Math.round((Number(detections[0].confidence) || 0) * 10) / 10;
                return (
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    onPress={() => setSelectedDetection({ detection: detections[0], index: 0 })}
                    style={styles.photoDetectionSummary}
                  >
                    <AppText style={styles.photoDetectionTitle}>
                      {copy.class} {details.label}
                      {details.displayQualityGrade ? ` • ${details.displayQualityGrade}` : ''}
                    </AppText>
                    <AppText style={styles.photoDetectionSubtitle}>
                      {copy.confidence} {confidence}% • {copy.detailsTitle}
                    </AppText>
                  </AppTouchableOpacity>
                );
              })()}
            </AppView>
          )}

          {mode === 'photo' && !!selectionStatus && (
            <AppText numberOfLines={3} style={styles.selectionStatus}>{selectionStatus}</AppText>
          )}

          <AppView style={styles.photoActions}>
            {mode === 'live' ? (
              <AppTouchableOpacity
                accessibilityRole="button"
                disabled={!permission?.granted || (!localModelReady && !isRunning)}
                onPress={isRunning ? stopLiveScan : startLiveScan}
                style={[
                  styles.photoPrimaryButton,
                  isRunning && styles.stopButton,
                  (!permission?.granted || (!localModelReady && !isRunning)) && styles.disabledButton,
                ]}
              >
                <Feather name={isRunning ? 'square' : 'radio'} size={19} color="#09251C" />
                <AppText style={styles.photoPrimaryButtonText}>
                  {isRunning ? copy.stopLiveScan : copy.startLiveScan}
                </AppText>
              </AppTouchableOpacity>
            ) : detections.length === 0 ? (
              <AppTouchableOpacity
                accessibilityRole="button"
                disabled={!permission?.granted || !localModelReady || analyzing}
                onPress={capturedImageUri ? handleRetakePhoto : () => analyzeFrame(false)}
                style={[
                  styles.photoPrimaryButton,
                  (!permission?.granted || !localModelReady || analyzing) && styles.disabledButton,
                ]}
              >
                {analyzing
                  ? <ActivityIndicator color="#09251C" />
                  : <Feather name="camera" size={19} color="#09251C" />}
                <AppText style={styles.photoPrimaryButtonText}>
                  {capturedImageUri ? copy.takeAnother : copy.captureAnalyze}
                </AppText>
              </AppTouchableOpacity>
            ) : (
              <>
                {!allDetectionsSaved && (
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    disabled={savingSelections}
                    onPress={saveAllDetections}
                    style={[styles.photoPrimaryButton, savingSelections && styles.disabledButton]}
                  >
                    {savingSelections
                      ? <ActivityIndicator color="#09251C" />
                      : <Feather name="save" size={18} color="#09251C" />}
                    <AppText style={styles.photoPrimaryButtonText}>
                      {copy.saveAll} ({detections.filter((_, index) => !savedDetectionIndexes.includes(index)).length})
                    </AppText>
                  </AppTouchableOpacity>
                )}
                <AppView style={styles.photoSecondaryActions}>
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    onPress={() => {
                      setSelectionStatus('');
                      setReviewOpen(true);
                    }}
                    style={[styles.photoSecondaryButton, styles.photoSecondaryActionItem]}
                  >
                    <Feather name="check-square" size={16} color="#D8E6DF" />
                    <AppText numberOfLines={2} style={styles.photoSecondaryButtonText}>
                      {copy.chooseDetections}
                    </AppText>
                  </AppTouchableOpacity>
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    onPress={handleRetakePhoto}
                    style={[styles.photoRetakeButton, styles.photoSecondaryActionItem]}
                  >
                    <Feather name="camera" size={16} color="#D8E6DF" />
                    <AppText numberOfLines={2} style={styles.photoRetakeText}>
                      {copy.takeAnother}
                    </AppText>
                  </AppTouchableOpacity>
                </AppView>
              </>
            )}
          </AppView>

          <AppText style={styles.photoOfflineNotice}>
            {mode === 'photo' ? copy.offlineSave : copy.offlineLive}
          </AppText>
        </AppView>
      </AppView>
    </ScrollView>
  );

  return (
    <AppSafeAreaView
      style={styles.container}
      edges={Platform.OS === 'android' ? ['bottom'] : ['top', 'bottom']}
    >
      <AppStatusBar barStyle="light-content" backgroundColor="#09251C" translucent={false} />
      {localAssets && (
        <AppView pointerEvents="none" style={styles.localInferenceWebViewWrapper}>
          <WebView
            ref={webViewRef}
            source={{ uri: localAssets.htmlUri }}
            onMessage={handleLocalModelMessage}
            onError={(event) => {
              const message = event.nativeEvent.description || 'The local bunga ML page failed to load.';
              setLocalModelReady(false);
              setLocalModelError(message);
              pendingInferenceRef.current?.reject(new Error(message));
            }}
            javaScriptEnabled
            allowFileAccess
            allowFileAccessFromFileURLs
            allowUniversalAccessFromFileURLs
            allowingReadAccessToURL={localAssets.directoryUri}
            originWhitelist={['*']}
            containerStyle={styles.localInferenceWebViewContainer}
            style={styles.localInferenceWebView}
          />
        </AppView>
      )}
      <AppView style={styles.header}>
        <AppTouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </AppTouchableOpacity>
        <AppView style={styles.headerText}>
          <AppText style={styles.title}>{copy.title}</AppText>
          <AppText style={styles.subtitle}>
            {mode === 'photo' ? copy.subtitle : copy.liveSubtitle}
          </AppText>
        </AppView>
        <AppView style={styles.headerSpacer} />
      </AppView>

      {modePicker}

      {analysisContent}

      <Modal
        visible={!!selectedDetection}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDetection(null)}
      >
        <AppView style={styles.modalBackdrop}>
          <AppView style={styles.detailsModal}>
            {selectedDetection && (() => {
              const details = localizedDetails(selectedDetection.detection);
              const confidence = Math.round((Number(selectedDetection.detection.confidence) || 0) * 10) / 10;
              const variety = selectedDetection.detection.variant;
              const varietyConfidence = Math.round((Number(variety?.confidence) || 0) * 10) / 10;
              return (
                <>
                  <AppView style={styles.modalHeader}>
                    <AppView style={styles.reviewHeaderText}>
                      <AppText style={styles.modalTitle}>{copy.detailsTitle}</AppText>
                      <AppText style={styles.modalSubtitle}>
                        {copy.class} {details.label}
                      </AppText>
                    </AppView>
                    <AppTouchableOpacity
                      onPress={() => setSelectedDetection(null)}
                      accessibilityRole="button"
                      accessibilityLabel={copy.close}
                      style={styles.modalCloseButton}
                    >
                      <Feather name="x" size={20} color="#D8E6DF" />
                    </AppTouchableOpacity>
                  </AppView>
                  <ScrollView style={styles.detailsScroll} showsVerticalScrollIndicator={false}>
                    <AppView style={styles.detailRow}>
                      <AppText style={styles.detailLabel}>{copy.variety}</AppText>
                      <AppText style={styles.detailValue}>
                        {variety
                          ? `${variety.class} • ${varietyConfidence}% ${copy.confidence.toLowerCase()}`
                          : copy.varietyNotDetected}
                      </AppText>
                    </AppView>
                    {!!details.displayQualityGrade && (
                      <AppView style={styles.detailRow}>
                        <AppText style={styles.detailLabel}>{copy.qualityGrade}</AppText>
                        <AppText style={styles.detailValue}>{details.displayQualityGrade}</AppText>
                      </AppView>
                    )}
                    {!!details.displayHealthBand && (
                      <AppView style={styles.detailRow}>
                        <AppText style={styles.detailLabel}>{copy.healthRating}</AppText>
                        <AppText style={styles.detailValue}>{details.displayHealthBand}</AppText>
                      </AppView>
                    )}
                    <AppView style={styles.detailRow}>
                      <AppText style={styles.detailLabel}>{copy.confidence}</AppText>
                      <AppText style={styles.detailValue}>{confidence}%</AppText>
                    </AppView>
                    <AppText style={styles.adviceTitle}>{copy.adviceTitle}</AppText>
                    <AppText style={styles.adviceText}>{details.displayAdvice}</AppText>
                    {!!details.displayHealthBand && (
                      <AppText style={styles.disclaimer}>{copy.healthGuideNote}</AppText>
                    )}
                    {!!details.displayQualityGrade && (
                      <AppText style={styles.disclaimer}>{copy.qualityGuideNote}</AppText>
                    )}
                    <AppText style={styles.disclaimer}>{copy.disclaimer}</AppText>
                    {!!selectionStatus && (
                      <AppText style={styles.selectionStatus}>{selectionStatus}</AppText>
                    )}
                  </ScrollView>
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    onPress={() => setSelectedDetection(null)}
                    style={styles.modalDoneButton}
                  >
                    <AppText style={styles.modalDoneText}>{copy.done}</AppText>
                  </AppTouchableOpacity>
                </>
              );
            })()}
          </AppView>
        </AppView>
      </Modal>

      <Modal
        visible={reviewOpen && mode === 'photo'}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewOpen(false)}
      >
        <AppView style={styles.modalBackdrop}>
          <AppView style={styles.reviewModal}>
            <AppView style={styles.modalHeader}>
              <AppView style={styles.reviewHeaderText}>
                <AppText style={styles.modalTitle}>{copy.reviewTitle}</AppText>
                <AppText style={styles.modalSubtitle}>{copy.reviewHelp}</AppText>
              </AppView>
              <AppTouchableOpacity
                onPress={() => !savingSelections && setReviewOpen(false)}
                disabled={savingSelections}
                accessibilityRole="button"
                accessibilityLabel={copy.close}
                style={styles.modalCloseButton}
              >
                <Feather name="x" size={20} color="#D8E6DF" />
              </AppTouchableOpacity>
            </AppView>
            <AppTouchableOpacity
              accessibilityRole="button"
              onPress={toggleSelectAllDetections}
              disabled={savingSelections}
              style={styles.selectAllButton}
            >
              <Feather
                name={allSelectableDetectionsSelected ? 'check-square' : 'square'}
                size={18}
                color="#79D9A5"
              />
              <AppText style={styles.selectAllText}>
                {allSelectableDetectionsSelected ? copy.clearAll : copy.selectAll}
              </AppText>
            </AppTouchableOpacity>
            <ScrollView style={styles.reviewList} contentContainerStyle={styles.reviewListContent}>
              {detections.map((detection, index) => {
                const details = localizedDetails(detection);
                const confidence = Math.round((Number(detection.confidence) || 0) * 10) / 10;
                const alreadySaved = savedDetectionIndexes.includes(index);
                const selected = selectedDetectionIndexes.includes(index) || alreadySaved;
                return (
                  <AppTouchableOpacity
                    key={`${detection.class}-${index}`}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    onPress={() => toggleDetectionSelection(index)}
                    disabled={savingSelections || alreadySaved}
                    style={[styles.reviewItem, selected && styles.reviewItemSelected, alreadySaved && styles.reviewItemSaved]}
                  >
                    <Feather
                      name={alreadySaved ? 'check-circle' : selected ? 'check-square' : 'square'}
                      size={20}
                      color={selected ? '#79D9A5' : '#AFC4B7'}
                    />
                    <AppView style={styles.reviewItemText}>
                      <AppText style={styles.reviewItemTitle}>
                        {copy.peppercorn} {index + 1} • {copy.class} {details.label}
                        {alreadySaved ? ` • ${copy.savedLabel}` : ''}
                      </AppText>
                      <AppText style={styles.reviewItemSubtitle}>
                        {details.displayQualityGrade ? `${copy.qualityGrade}: ${details.displayQualityGrade} • ` : ''}
                        {details.displayHealthBand ? `${copy.healthRating}: ${details.displayHealthBand} • ` : ''}
                        {copy.confidence} {confidence}% • {copy.variety} {detection.variant?.class || copy.varietyNotDetected}
                      </AppText>
                    </AppView>
                  </AppTouchableOpacity>
                );
              })}
            </ScrollView>
            <AppText style={styles.disclaimer}>{copy.disclaimer}</AppText>
            <AppTouchableOpacity
              accessibilityRole="button"
              onPress={saveSelectedDetections}
              disabled={savingSelections || !selectedDetectionIndexes.some((index) => !savedDetectionIndexes.includes(index))}
              style={styles.modalDoneButton}
            >
              {savingSelections
                ? <ActivityIndicator color="#09251C" />
                : <AppText style={styles.modalDoneText}>
                  {copy.saveSelected} ({selectedDetectionIndexes.filter((index) => !savedDetectionIndexes.includes(index)).length})
                </AppText>}
            </AppTouchableOpacity>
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
  localInferenceWebViewWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 2,
    height: 2,
    opacity: 0,
    overflow: 'hidden',
  },
  localInferenceWebViewContainer: {
    flex: 0,
    width: 2,
    height: 2,
  },
  localInferenceWebView: {
    flex: 0,
    width: 2,
    height: 2,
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
  compactModePicker: {
    marginVertical: 4,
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
  compactPhotoContent: {
    paddingHorizontal: 8,
    paddingBottom: 6,
    gap: 6,
  },
  photoTopControls: {
    gap: 4,
  },
  photoBottomControls: {
    gap: 6,
  },
  languageSection: {
    minHeight: 42,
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
    minHeight: 30,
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
  languageError: {
    color: '#FFD166',
    fontSize: 13,
    marginTop: -4,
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
  cameraFrame: {
    flex: 1,
    alignSelf: 'center',
    minHeight: 220,
    marginHorizontal: 12,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#13251D',
  },
  photoCameraFrame: {
    flex: 1,
    alignSelf: 'stretch',
    width: '100%',
    minHeight: 240,
    marginHorizontal: 0,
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
  photoResults: {
    gap: 5,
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
  classBreakdownTitle: {
    color: '#BCD1C4',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  classCounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  classCountItem: {
    minWidth: 62,
    minHeight: 38,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#173A2D',
  },
  classCountValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  classCountLabel: {
    color: '#BCD1C4',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 1,
  },
  photoDetectionSummary: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#35624D',
    borderRadius: 9,
    backgroundColor: '#102D22',
  },
  photoDetectionTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  photoDetectionSubtitle: {
    color: '#BCD1C4',
    fontSize: 11,
    marginTop: 2,
  },
  photoActions: {
    gap: 6,
  },
  photoSecondaryActions: {
    flexDirection: 'row',
    gap: 8,
  },
  photoSecondaryActionItem: {
    flex: 1,
    paddingHorizontal: 10,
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
  photoPermissionPanel: {
    padding: 8,
    minHeight: 130,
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
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  photoAllowButtonText: {
    color: '#09251C',
    fontSize: 14,
    fontWeight: '700',
  },
  targetGuide: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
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
  liveBadge: {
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
  liveBadgeText: {
    color: '#FFB2B2',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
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
  allowButton: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#79D9A5',
  },
  selectionStatus: {
    color: '#BCD1C4',
    fontSize: 14,
    textAlign: 'center',
    marginHorizontal: 16,
    marginTop: 5,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF6262',
  },
  stopButton: {
    backgroundColor: '#FFB2B2',
  },
  disabledButton: {
    opacity: 0.55,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  detailsModal: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    alignSelf: 'center',
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#102D22',
    borderWidth: 1,
    borderColor: '#35624D',
  },
  detailsScroll: {
    flexShrink: 1,
  },
  reviewModal: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '85%',
    alignSelf: 'center',
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#102D22',
    borderWidth: 1,
    borderColor: '#35624D',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  reviewHeaderText: {
    flex: 1,
    paddingRight: 8,
  },
  selectAllButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  selectAllText: {
    color: '#79D9A5',
    fontSize: 15,
    fontWeight: '700',
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#BCD1C4',
    fontSize: 15,
    marginTop: 4,
  },
  modalCloseButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#244B3B',
  },
  detailRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#244B3B',
  },
  detailLabel: {
    color: '#AFC4B7',
    fontSize: 15,
  },
  detailValue: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
  },
  adviceTitle: {
    color: '#79D9A5',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 14,
  },
  adviceText: {
    color: '#E1EEE6',
    fontSize: 15,
    lineHeight: 23,
    marginTop: 6,
  },
  disclaimer: {
    color: '#AFC4B7',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  modalDoneButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    borderRadius: 10,
    backgroundColor: '#79D9A5',
  },
  modalDoneText: {
    color: '#09251C',
    fontSize: 16,
    fontWeight: '800',
  },
  reviewList: {
    flexShrink: 1,
  },
  reviewListContent: {
    gap: 8,
    paddingBottom: 4,
  },
  reviewItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#35624D',
    borderRadius: 11,
    backgroundColor: '#173A2D',
  },
  reviewItemSelected: {
    borderColor: '#79D9A5',
  },
  reviewItemSaved: {
    opacity: 0.7,
  },
  reviewItemText: {
    flex: 1,
  },
  reviewItemTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  reviewItemSubtitle: {
    color: '#BCD1C4',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
});

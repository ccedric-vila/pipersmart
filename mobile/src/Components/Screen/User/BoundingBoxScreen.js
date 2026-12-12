import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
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
import { Feather } from '@expo/vector-icons';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { useFocusEffect } from '@react-navigation/native';
import { getToken } from '../../utils/helpers';
import {
  ensureGuestAnalysisAllowance,
  recordGuestAnalysis,
  validateSelectedDetections,
} from '../../../utils/diseaseAnalysisService';

const BOX_COLORS = ['#42E08C', '#FFD166', '#5CC8FF', '#FF7A7A'];
const MAX_ANALYSIS_IMAGE_DIMENSION = 1024;
const ANALYSIS_IMAGE_COMPRESSION = 0.7;
const CONFIDENCE_FILTERS = [
  { label: 'All', value: 0 },
  { label: '10%', value: 10 },
  { label: '20%', value: 20 },
  { label: '30%', value: 30 },
];

const getDetectionDetails = (detection) => {
  const rawClass = String(detection?.class || '');
  const confidence = Number(detection?.confidence) || 0;
  const classMatch = rawClass.match(/(?:Class\s*)?([A-D])[-_]([a-d])/i);

  if (/^rotten$/i.test(rawClass.trim())) {
    return {
      label: 'Rotten',
      ripeness: 'Rotten',
      healthClass: null,
      healthPercentage: null,
      grade: 'Reject',
      advice: 'The model classified this bunga as rotten. Visually verify the result and separate affected peppercorns from healthy harvest.',
    };
  }

  if (!classMatch) {
    return {
      label: rawClass || 'Bunga',
      ripeness: 'Unavailable',
      healthClass: null,
      healthPercentage: null,
      grade: 'Unknown',
      advice: 'The detected class could not be interpreted. Verify this bunga visually.',
    };
  }

  const ripenessLetter = classMatch[1].toUpperCase();
  const healthClass = classMatch[2].toLowerCase();
  const ripenessRange = {
    A: [76, 100],
    B: [51, 75],
    C: [26, 50],
    D: [0, 25],
  }[ripenessLetter];
  const healthRange = {
    a: [76, 100],
    b: [51, 75],
    c: [26, 50],
    d: [0, 25],
  }[healthClass];
  const ripeness = ripenessLetter === 'A' || ripenessLetter === 'B' ? 'Ripe' : 'Unripe';
  const healthPercentage = Math.round((healthRange[0] + (confidence / 100) * (healthRange[1] - healthRange[0])) * 10) / 10;
  let grade = 'Commercial';

  if (ripeness === 'Ripe' && healthClass === 'a') grade = 'Premium';
  else if (ripeness === 'Ripe' && healthClass === 'b') grade = 'Standard';
  else if (ripeness === 'Unripe' && (healthClass === 'a' || healthClass === 'b')) grade = 'Standard';

  return {
    label: `${ripenessLetter}-${healthClass}`,
    ripeness,
    ripenessPercentage: Math.round((ripenessRange[0] + (confidence / 100) * (ripenessRange[1] - ripenessRange[0])) * 10) / 10,
    healthClass,
    healthPercentage,
    grade,
    advice: `Predicted ${grade.toLowerCase()} grade. Treat this as a screening result: visually verify the bunga and its condition before harvesting or sorting.`,
  };
};

const DetectionBoxes = ({ detections, imageSize, frameSize, interactive = false, classOnly = false, onDetectionPress }) => {
  if (!detections.length || !imageSize || !frameSize.width || !frameSize.height) {
    return null;
  }

  const [imageWidth, imageHeight] = imageSize;
  if (!imageWidth || !imageHeight) return null;

  const scale = Math.max(frameSize.width / imageWidth, frameSize.height / imageHeight);
  const offsetX = (frameSize.width - imageWidth * scale) / 2;
  const offsetY = (frameSize.height - imageHeight * scale) / 2;

  return (
    <View pointerEvents={interactive ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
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
          const labelWidth = Math.min(frameSize.width, Math.max(54, Math.min(190, label.length * 7 + 16)));
          const labelX = Math.max(0, Math.min(x, frameSize.width - labelWidth));
          const labelY = y >= 25 ? y - 25 : Math.min(frameSize.height - 23, boxBottom);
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
                height={23}
                fill={color}
                rx={4}
                onPress={selectDetection}
                accessibilityRole={interactive ? 'button' : undefined}
                accessibilityLabel={interactive ? `Show details for ${details.label}` : undefined}
              />
              <SvgText
                x={labelX + 7}
                y={labelY + 16}
                fill="#062417"
                fontSize={12}
                fontWeight="700"
                onPress={selectDetection}
              >
                {label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};

export default function BoundingBoxScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState('photo');
  const [minimumConfidence, setMinimumConfidence] = useState(0);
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
  const cameraRef = useRef(null);
  const activeRef = useRef(false);
  const busyRef = useRef(false);
  const mountedRef = useRef(false);
  const nextScanRef = useRef(null);
  const capturedImageUriRef = useRef(null);
  const { width: screenWidth } = useWindowDimensions();
  const visibleDetections = detections.filter((detection) => {
    if (!detection) return false;
    if (minimumConfidence === 0) return true;

    const confidence = Number(detection.confidence);
    return Number.isFinite(confidence) && confidence >= minimumConfidence;
  });

  const analyzeFrame = useCallback(async (continuous = false) => {
    if (busyRef.current || !cameraRef.current) return;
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
        `[${scanRequestId}] Optimized upload image in ${Date.now() - optimizationStartedAt}ms: ` +
        `${photo.width}x${photo.height} -> ${optimizedImage.width}x${optimizedImage.height}`
      );
      if (continuous && !activeRef.current) return;
      setRequestStatus('Uploading image to backend…');
      console.log(`[${scanRequestId}] Uploading optimized image for bounding-box analysis.`);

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

      const formData = new FormData();
      formData.append('image', {
        uri: optimizedImage.uri,
        type: 'image/jpeg',
        name: `bunga_test_${Date.now()}.jpg`,
      });
      formData.append('save', 'false');

      const response = await axios.post(
        `${BACKEND_URL}/api/v1/predict/bunga-with-objects`,
        formData,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'Content-Type': 'multipart/form-data',
            'X-Request-ID': scanRequestId,
          },
          timeout: 120000,
        }
      );

      if (!mountedRef.current) return;
      const data = response.data || {};
      if (!Array.isArray(data.bunga_detections)) {
        throw new Error('Backend response did not include detection results.');
      }

      if (!token && data.success !== false) {
        await recordGuestAnalysis();
      }

      resultReceived = true;
      const confirmedRequestId = data.requestId || scanRequestId;
      setRequestId(confirmedRequestId);
      setRequestStatus('Backend confirmed receipt • result received');
      const nextDetections = data.bunga_detections;
      console.log(`[${confirmedRequestId}] Analysis result received by mobile (${nextDetections.length} detections).`);
      setSelectedDetectionIndexes(nextDetections.map((_, index) => index));
      setSavedDetectionIndexes([]);
      setSelectionStatus('');
      setDetections(nextDetections);
      setImageSize(data.image_size || null);
      setLastScan(data.ripeness
        ? `${data.ripeness}${data.health_class ? ` • Health ${data.health_class}` : ''}`
        : 'No bunga detected in this frame');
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
      if (scanError.code === 'ERR_CANCELED') return;
      setDetections([]);
      setSelectedDetectionIndexes([]);
      setSavedDetectionIndexes([]);
      setSelectionStatus('');
      setLastScan(null);
      setRequestStatus(`Request failed • ${scanRequestId}`);
      console.error(`[${scanRequestId}] Bounding-box request failed:`, scanError.message);
      setError(scanError.response?.data?.error || scanError.message || 'Analysis failed.');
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
  }, [navigation]);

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
    setRequestStatus('Waiting for first backend result…');
    setRequestId('');
    analyzeFrame(true);
  };

  const handlePrimaryAction = () => {
    if (mode === 'live') {
      if (isRunning) stopLiveScan();
      else startLiveScan();
      return;
    }
    analyzeFrame(false);
  };

  const handleModeChange = (nextMode) => {
    if (isRunning || analyzing) return;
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

  const primaryLabel = mode === 'live'
    ? (isRunning ? 'Stop live scan' : 'Start live scan')
    : 'Capture and analyze';
  const toggleDetectionSelection = (index) => {
    if (savingSelections || savedDetectionIndexes.includes(index)) return;
    setSelectedDetectionIndexes((current) => (
      current.includes(index)
        ? current.filter((selectedIndex) => selectedIndex !== index)
        : [...current, index]
    ));
  };
  const saveSelectedDetections = async () => {
    if (savingSelections) return;
    const token = await getToken();
    if (!token) {
      Alert.alert(
        'Login required',
        'Log in to save selected bunga to your analysis history.',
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

    if (!capturedImageUriRef.current) {
      setSelectionStatus('Capture a photo before saving detections.');
      return;
    }

    const indexesToSave = selectedDetectionIndexes.filter(
      (index) => !savedDetectionIndexes.includes(index)
    );
    if (!indexesToSave.length) {
      setSelectionStatus('Select at least one bunga that has not already been saved.');
      return;
    }

    const selectedDetections = indexesToSave.map((index) => detections[index]);
    const validationError = validateSelectedDetections(selectedDetections);
    if (validationError) {
      setSelectionStatus(validationError);
      return;
    }

    const scanRequestId = `bbox_save_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setSavingSelections(true);
    setSelectionStatus(`Saving ${indexesToSave.length} selected bunga…`);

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
      setSelectionStatus(`Saved ${data.savedCount} selected bunga to your analysis history.`);
      setReviewOpen(false);
    } catch (saveError) {
      const message = saveError.response?.data?.error || saveError.message || 'Could not save selected bunga.';
      console.error(`[${scanRequestId}] Failed to save selected detections:`, message);
      setSelectionStatus(`Save failed: ${message}`);
    } finally {
      setSavingSelections(false);
    }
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

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#09251C" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.title}>Bounding Box Test</Text>
          <Text style={styles.subtitle}>Black pepper bunga detector</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.modePicker}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'photo' }}
          onPress={() => handleModeChange('photo')}
          style={[styles.modeButton, mode === 'photo' && styles.modeButtonSelected]}
        >
          <Feather name="camera" size={16} color={mode === 'photo' ? '#09251C' : '#D8E6DF'} />
          <Text style={[styles.modeText, mode === 'photo' && styles.modeTextSelected]}>Single photo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'live' }}
          onPress={() => handleModeChange('live')}
          style={[styles.modeButton, mode === 'live' && styles.modeButtonSelected]}
        >
          <Feather name="radio" size={16} color={mode === 'live' ? '#09251C' : '#D8E6DF'} />
          <Text style={[styles.modeText, mode === 'live' && styles.modeTextSelected]}>Live scan</Text>
        </TouchableOpacity>
      </View>

      <View
        style={[styles.cameraFrame, { width: screenWidth - 24 }]}
        onLayout={(event) => {
          const { width: frameWidth, height: frameHeight } = event.nativeEvent.layout;
          setCameraSize({ width: frameWidth, height: frameHeight });
        }}
      >
        {permission?.granted ? (
          <>
            <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
            {capturedImageUri && (
              <Image
                source={{ uri: capturedImageUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            )}
            <DetectionBoxes
              detections={visibleDetections}
              imageSize={imageSize}
              frameSize={cameraSize}
              interactive={mode === 'photo'}
              classOnly={mode === 'photo'}
              onDetectionPress={(detection, index) => setSelectedDetection({ detection, index })}
            />
            {!detections.length && !capturedImageUri && (
              <View pointerEvents="none" style={styles.targetGuide}>
                <View style={styles.guideCornerTopLeft} />
                <View style={styles.guideCornerTopRight} />
                <View style={styles.guideCornerBottomLeft} />
                <View style={styles.guideCornerBottomRight} />
                <Text style={styles.guideText}>Center a pepper bunga in the frame</Text>
              </View>
            )}
            {analyzing && (
              <View style={styles.analyzingBadge}>
                <ActivityIndicator size="small" color="#09251C" />
                <Text style={styles.analyzingText}>{requestStatus}</Text>
              </View>
            )}
          </>
        ) : (
          <View style={styles.permissionPanel}>
            <Feather name="camera" size={40} color="#79D9A5" />
            <Text style={styles.permissionTitle}>Camera access needed</Text>
            <Text style={styles.permissionText}>Allow camera access to test bunga detection and bounding boxes.</Text>
            <TouchableOpacity style={styles.allowButton} onPress={requestCamera}>
              <Text style={styles.allowButtonText}>
                {permission?.canAskAgain === false ? 'Open settings' : 'Allow camera'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.resultPanel}>
        <View style={styles.resultText}>
          <Text style={styles.resultTitle}>
            {error ? 'Scan issue' : lastScan || (isRunning ? 'Waiting for first scan…' : 'Ready to scan')}
          </Text>
          <Text style={styles.resultSubtitle}>
            {error || (analyzing
              ? requestStatus
              : scanDuration !== null
              ? `${visibleDetections.length} of ${detections.length} boxes shown • ${minimumConfidence === 0 ? 'all returned detections' : `≥${minimumConfidence}% confidence`} • ${(scanDuration / 1000).toFixed(1)}s`
              : requestStatus || (mode === 'live'
                ? 'Scans one frame at a time; each box updates after inference.'
                : 'No image is saved to your analysis history.'))}
          </Text>
          {!!requestId && !analyzing && !error && (
            <Text style={styles.requestIdText}>Request ID: {requestId}</Text>
          )}
        </View>
        {visibleDetections.length > 0 && (
          <View style={styles.detectionCount}>
            <Text style={styles.detectionCountText}>{visibleDetections.length}</Text>
          </View>
        )}
      </View>

      {mode === 'photo' && detections.length > 0 && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            setSelectionStatus('');
            setReviewOpen(true);
          }}
          style={styles.reviewButton}
        >
          <Feather name="check-square" size={17} color="#09251C" />
          <Text style={styles.reviewButtonText}>Review bunga to save</Text>
        </TouchableOpacity>
      )}
      {mode === 'photo' && capturedImageUri && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleRetakePhoto}
          style={styles.retakeButton}
        >
          <Feather name="camera" size={16} color="#D8E6DF" />
          <Text style={styles.retakeButtonText}>Retake photo / Open camera</Text>
        </TouchableOpacity>
      )}
      {!!selectionStatus && mode === 'photo' && (
        <Text style={styles.selectionStatus}>{selectionStatus}</Text>
      )}

      <View style={styles.confidencePicker}>
        <Text style={styles.confidenceLabel}>Show boxes</Text>
        <View style={styles.confidenceOptions}>
          {CONFIDENCE_FILTERS.map(({ label, value }) => (
            <TouchableOpacity
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: minimumConfidence === value }}
              accessibilityLabel={value === 0 ? 'Show all returned bunga detections' : `Show detections at ${value}% confidence or higher`}
              onPress={() => setMinimumConfidence(value)}
              style={[
                styles.confidenceButton,
                minimumConfidence === value && styles.confidenceButtonSelected,
              ]}
            >
              <Text
                style={[
                  styles.confidenceButtonText,
                  minimumConfidence === value && styles.confidenceButtonTextSelected,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.controls}>
        {mode === 'live' && isRunning && (
          <View style={styles.liveIndicator}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          disabled={!permission?.granted || analyzing && mode === 'photo'}
          onPress={handlePrimaryAction}
          style={[
            styles.primaryButton,
            mode === 'live' && isRunning && styles.stopButton,
            (!permission?.granted || analyzing && mode === 'photo') && styles.disabledButton,
          ]}
        >
          {analyzing && mode === 'photo'
            ? <ActivityIndicator color="#09251C" />
            : <Feather name={mode === 'live' && isRunning ? 'square' : 'crosshair'} size={19} color="#09251C" />}
          <Text style={styles.primaryButtonText}>{primaryLabel}</Text>
        </TouchableOpacity>
        <Text style={styles.footerHint}>
          Live mode waits for each result before capturing another frame.
        </Text>
      </View>

      <Modal
        visible={!!selectedDetection && mode === 'photo'}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDetection(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailsModal}>
            {selectedDetection && (() => {
              const details = getDetectionDetails(selectedDetection.detection);
              const confidence = Math.round((Number(selectedDetection.detection.confidence) || 0) * 10) / 10;
              return (
                <>
                  <View style={styles.modalHeader}>
                    <View>
                      <Text style={styles.modalTitle}>Bunga details</Text>
                      <Text style={styles.modalSubtitle}>Class {details.label}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setSelectedDetection(null)}
                      accessibilityRole="button"
                      accessibilityLabel="Close detection details"
                      style={styles.modalCloseButton}
                    >
                      <Feather name="x" size={20} color="#D8E6DF" />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Ripeness</Text>
                    <Text style={styles.detailValue}>
                      {details.ripeness}
                      {details.ripenessPercentage !== undefined ? ` • estimated ${details.ripenessPercentage}%` : ''}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Health</Text>
                    <Text style={styles.detailValue}>
                      {details.healthClass
                        ? `Class ${details.healthClass} • estimated ${details.healthPercentage}%`
                        : 'Not applicable'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Confidence</Text>
                    <Text style={styles.detailValue}>{confidence}%</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Predicted grade</Text>
                    <Text style={styles.detailValue}>{details.grade}</Text>
                  </View>
                  <Text style={styles.adviceTitle}>Advice</Text>
                  <Text style={styles.adviceText}>{details.advice}</Text>
                  <Text style={styles.disclaimer}>
                    Ripeness and health percentages are estimates derived from the predicted class and confidence, not direct measurements.
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => setSelectedDetection(null)}
                    style={styles.modalDoneButton}
                  >
                    <Text style={styles.modalDoneText}>Done</Text>
                  </TouchableOpacity>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      <Modal
        visible={reviewOpen && mode === 'photo'}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.reviewModal}>
            <View style={styles.modalHeader}>
              <View style={styles.reviewHeaderText}>
                <Text style={styles.modalTitle}>Review detected bunga</Text>
                <Text style={styles.modalSubtitle}>
                  Select the detections you want to save to your analysis history.
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => !savingSelections && setReviewOpen(false)}
                disabled={savingSelections}
                accessibilityRole="button"
                accessibilityLabel="Close detection review"
                style={styles.modalCloseButton}
              >
                <Feather name="x" size={20} color="#D8E6DF" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.reviewList} contentContainerStyle={styles.reviewListContent}>
              {detections.map((detection, index) => {
                const details = getDetectionDetails(detection);
                const confidence = Math.round((Number(detection.confidence) || 0) * 10) / 10;
                const alreadySaved = savedDetectionIndexes.includes(index);
                const selected = selectedDetectionIndexes.includes(index) || alreadySaved;
                return (
                  <TouchableOpacity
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
                    <View style={styles.reviewItemText}>
                      <Text style={styles.reviewItemTitle}>
                        Bunga {index + 1} • Class {details.label}{alreadySaved ? ' • Saved' : ''}
                      </Text>
                      <Text style={styles.reviewItemSubtitle}>
                        Health {details.healthClass ? `${details.healthClass} • estimated ${details.healthPercentage}%` : 'N/A'}
                        {' • '}{confidence}% confidence • {details.grade}
                      </Text>
                      <Text style={styles.reviewAdvice}>{details.advice}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <Text style={styles.disclaimer}>
              Each selected bunga is saved as its own analysis record, linked to this captured photo.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={saveSelectedDetections}
              disabled={savingSelections || !selectedDetectionIndexes.some((index) => !savedDetectionIndexes.includes(index))}
              style={styles.modalDoneButton}
            >
              {savingSelections
                ? <ActivityIndicator color="#09251C" />
                : <Text style={styles.modalDoneText}>
                  Save selected ({selectedDetectionIndexes.filter((index) => !savedDetectionIndexes.includes(index)).length})
                </Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09251C',
  },
  header: {
    height: 56,
    paddingHorizontal: 14,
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
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    color: '#B9D2C4',
    fontSize: 12,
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
    fontSize: 13,
    fontWeight: '600',
  },
  modeTextSelected: {
    color: '#09251C',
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
  guideText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 5,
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
    fontSize: 12,
    fontWeight: '600',
  },
  permissionPanel: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 16,
  },
  permissionText: {
    color: '#C4D8CC',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
  },
  allowButton: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#79D9A5',
  },
  allowButtonText: {
    color: '#09251C',
    fontWeight: '700',
  },
  resultPanel: {
    minHeight: 72,
    marginHorizontal: 12,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#173A2D',
  },
  reviewButton: {
    minHeight: 42,
    marginHorizontal: 12,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    backgroundColor: '#79D9A5',
  },
  reviewButtonText: {
    color: '#09251C',
    fontSize: 12,
    fontWeight: '800',
  },
  retakeButton: {
    minHeight: 40,
    marginHorizontal: 12,
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#79D9A5',
    borderRadius: 10,
    backgroundColor: '#173A2D',
  },
  retakeButtonText: {
    color: '#D8E6DF',
    fontSize: 12,
    fontWeight: '700',
  },
  selectionStatus: {
    color: '#BCD1C4',
    fontSize: 11,
    textAlign: 'center',
    marginHorizontal: 16,
    marginTop: 5,
  },
  confidencePicker: {
    minHeight: 42,
    marginHorizontal: 12,
    marginTop: 6,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    backgroundColor: '#173A2D',
  },
  confidenceLabel: {
    color: '#BCD1C4',
    fontSize: 11,
    fontWeight: '600',
  },
  confidenceOptions: {
    flexDirection: 'row',
    gap: 6,
  },
  confidenceButton: {
    minWidth: 42,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#244B3B',
  },
  confidenceButtonSelected: {
    backgroundColor: '#79D9A5',
  },
  confidenceButtonText: {
    color: '#D8E6DF',
    fontSize: 11,
    fontWeight: '700',
  },
  confidenceButtonTextSelected: {
    color: '#09251C',
  },
  resultText: {
    flex: 1,
  },
  resultTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  resultSubtitle: {
    color: '#BCD1C4',
    fontSize: 11,
    marginTop: 4,
  },
  requestIdText: {
    color: '#8EAD9C',
    fontSize: 9,
    marginTop: 3,
  },
  detectionCount: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#79D9A5',
  },
  detectionCountText: {
    color: '#09251C',
    fontWeight: '800',
  },
  controls: {
    minHeight: 105,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF6262',
  },
  liveText: {
    color: '#FFB2B2',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  primaryButton: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 12,
    backgroundColor: '#79D9A5',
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
    alignSelf: 'center',
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#102D22',
    borderWidth: 1,
    borderColor: '#35624D',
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
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#BCD1C4',
    fontSize: 12,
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
    fontSize: 12,
  },
  detailValue: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  adviceTitle: {
    color: '#79D9A5',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 14,
  },
  adviceText: {
    color: '#E1EEE6',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  disclaimer: {
    color: '#AFC4B7',
    fontSize: 10,
    lineHeight: 15,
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
    fontSize: 13,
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
    fontSize: 12,
    fontWeight: '800',
  },
  reviewItemSubtitle: {
    color: '#BCD1C4',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  reviewAdvice: {
    color: '#D5E4DA',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 5,
  },
  primaryButtonText: {
    color: '#09251C',
    fontSize: 14,
    fontWeight: '800',
  },
  footerHint: {
    color: '#AFC4B7',
    fontSize: 10,
    marginTop: 7,
  },
});

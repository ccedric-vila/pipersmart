import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Alert, Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { BACKEND_URL } from 'react-native-dotenv';
import { getToken } from '../Components/utils/helpers';

export const MAX_ANALYSIS_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_ANALYSIS_IMAGE_DIMENSION = 1024;
export const MIN_ANALYSIS_IMAGE_DIMENSION = 128;
export const ANALYSIS_QUEUE_KEY = 'pipersmart:disease-analysis-queue';
export const ANALYSIS_HISTORY_KEYS = {
  leaf: 'pipersmart:leaf-history',
  bunga: 'pipersmart:bunga-history',
};
export const GUEST_ANALYSIS_LIMIT = 3;
export const GUEST_ANALYSIS_COUNT_KEY = 'pipersmart:guest-analysis-count';

export const getGuestAnalysisCount = async () => {
  const storedCount = await AsyncStorage.getItem(GUEST_ANALYSIS_COUNT_KEY);
  const count = storedCount === null ? 0 : Number(storedCount);
  if (!Number.isInteger(count) || count < 0) {
    throw new Error('Could not read guest analysis usage. Please restart the app and try again.');
  }
  return count;
};

export const recordGuestAnalysis = async () => {
  const nextCount = (await getGuestAnalysisCount()) + 1;
  await AsyncStorage.setItem(GUEST_ANALYSIS_COUNT_KEY, String(nextCount));
  return nextCount;
};

export const ensureGuestAnalysisAllowance = async (navigation) => {
  if (await getToken()) return true;
  if (await getGuestAnalysisCount() < GUEST_ANALYSIS_LIMIT) return true;

  Alert.alert(
    'Login required',
    'You have used your 3 free analyses. Log in to continue analyzing pepper leaves and bunga.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Log in', onPress: () => navigation?.navigate('Login') },
      {
        text: 'Create account',
        onPress: () => navigation?.navigate('Register', { role: 'farmer' }),
      },
    ]
  );
  return false;
};

export const validateAnalysisImage = (asset) => {
  if (!asset?.uri) return 'Please select an image first.';
  if (asset.fileSize && asset.fileSize > MAX_ANALYSIS_IMAGE_BYTES) {
    return 'Image is too large. Choose an image smaller than 10 MB.';
  }
  if (asset.width && asset.height) {
    if (asset.width < MIN_ANALYSIS_IMAGE_DIMENSION || asset.height < MIN_ANALYSIS_IMAGE_DIMENSION) {
      return 'Image is too small. Choose an image at least 128 x 128 pixels.';
    }
  }
  return null;
};

export const prepareAnalysisImage = async (asset) => {
  const uri = asset?.uri;
  const validationError = validateAnalysisImage(asset);
  if (validationError) throw new Error(validationError);

  const context = ImageManipulator.manipulate(uri, {
    maxWidth: MAX_ANALYSIS_IMAGE_DIMENSION,
    maxHeight: MAX_ANALYSIS_IMAGE_DIMENSION,
  });
  const rendered = await context.renderAsync();
  const prepared = await rendered.saveAsync({
    compress: 0.72,
    format: SaveFormat.JPEG,
  });

  return {
    ...prepared,
    type: 'image/jpeg',
    name: `${asset.name || 'pipersmart-analysis'}-${Date.now()}.jpg`,
  };
};

const createImageFormData = (preparedImage, fields = {}) => {
  const formData = new FormData();
  formData.append('image', {
    uri: preparedImage.uri,
    type: 'image/jpeg',
    name: preparedImage.name,
  });
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, String(value));
  });
  return formData;
};

export const analyzeLeafImage = async ({ asset, signal }) => {
  const preparedImage = await prepareAnalysisImage(asset);
  const token = await getToken();

  const requestId = `leaf_${Date.now()}`;
  const formData = createImageFormData(preparedImage, { requestId });
  const response = await axios.post(
    `${BACKEND_URL}/api/v1/predict/disease`,
    formData,
    {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'Content-Type': 'multipart/form-data',
        'X-Request-Id': requestId,
      },
      params: token ? undefined : { save: false },
      timeout: 120000,
      signal,
    },
  );
  return response.data;
};

export const analyzeBungaImage = async ({ asset, signal }) => {
  const preparedImage = await prepareAnalysisImage(asset);
  const token = await getToken();

  const requestId = `bunga_${Date.now()}`;
  const formData = createImageFormData(preparedImage, {
    platform: Platform.OS,
    device: Platform.OS,
  });
  const response = await axios.post(
    `${BACKEND_URL}/api/v1/predict/bunga-with-objects`,
    formData,
    {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'Content-Type': 'multipart/form-data',
        'X-Platform': Platform.OS,
        'X-Device': Platform.OS,
        'X-Request-Id': requestId,
      },
      params: token ? undefined : { save: false },
      timeout: 120000,
      signal,
    },
  );
  return response.data;
};

export const cacheAnalysisHistory = async (type, result) => {
  const key = ANALYSIS_HISTORY_KEYS[type];
  if (!key) return;
  const cached = await AsyncStorage.getItem(key);
  const history = cached ? JSON.parse(cached) : [];
  const nextHistory = [{ ...result, cachedAt: Date.now() }, ...history].slice(0, 50);
  await AsyncStorage.setItem(key, JSON.stringify(nextHistory));
};

export const getCachedAnalysisHistory = async (type) => {
  const key = ANALYSIS_HISTORY_KEYS[type];
  if (!key) return [];
  const cached = await AsyncStorage.getItem(key);
  return cached ? JSON.parse(cached) : [];
};

export const queueFailedAnalysis = async (type, asset) => {
  if (!asset?.uri) return;
  const cached = await AsyncStorage.getItem(ANALYSIS_QUEUE_KEY);
  const queue = cached ? JSON.parse(cached) : [];
  const item = {
    id: `${type}_${Date.now()}`,
    type,
    imageUri: asset.uri,
    asset: {
      uri: asset.uri,
      width: asset.width,
      height: asset.height,
      type: 'image/jpeg',
      name: asset.name || `${type}_${Date.now()}.jpg`,
    },
    queuedAt: Date.now(),
  };
  await AsyncStorage.setItem(
    ANALYSIS_QUEUE_KEY,
    JSON.stringify([...queue.filter((entry) => entry.id !== item.id), item].slice(-20)),
  );
};

export const getQueuedAnalyses = async () => {
  const cached = await AsyncStorage.getItem(ANALYSIS_QUEUE_KEY);
  return cached ? JSON.parse(cached) : [];
};

export const removeQueuedAnalysis = async (id) => {
  const cached = await AsyncStorage.getItem(ANALYSIS_QUEUE_KEY);
  const queue = cached ? JSON.parse(cached) : [];
  await AsyncStorage.setItem(
    ANALYSIS_QUEUE_KEY,
    JSON.stringify(queue.filter((entry) => entry.id !== id)),
  );
};

export const flushQueuedAnalyses = async () => {
  if (!(await getToken())) return;
  const queue = await getQueuedAnalyses();
  for (const item of queue) {
    try {
      const result = item.type === 'leaf'
        ? await analyzeLeafImage({ asset: item.asset })
        : await analyzeBungaImage({ asset: item.asset });
      await cacheAnalysisHistory(item.type, result);
      await removeQueuedAnalysis(item.id);
    } catch {
      // Keep failed items queued for a later retry.
    }
  }
};

export const validateSelectedDetections = (detections, options = {}) => {
  const maxSelections = options.maxSelections || 100;
  if (!Array.isArray(detections) || detections.length === 0) {
    return 'Select at least one detection.';
  }
  if (detections.length > maxSelections) {
    return `Select no more than ${maxSelections} detections.`;
  }
  for (const detection of detections) {
    if (!detection || !Array.isArray(detection.bbox) || detection.bbox.length !== 4) {
      return 'Each selected detection must include a valid bounding box.';
    }
    const bbox = detection.bbox.map(Number);
    if (
      bbox.some((coordinate) => !Number.isFinite(coordinate))
      || bbox[0] < 0
      || bbox[1] < 0
      || bbox[2] <= bbox[0]
      || bbox[3] <= bbox[1]
    ) {
      return 'One or more selected detections has invalid coordinates.';
    }
  }
  return null;
};


import { useCallback, useEffect, useRef, useState } from 'react';
import { getToken } from '../Components/utils/helpers';
import {
  analyzeBungaImage,
  analyzeLeafImage,
  cacheAnalysisHistory,
  ensureGuestAnalysisAllowance,
  queueFailedAnalysis,
  recordGuestAnalysis,
  validateAnalysisImage,
} from '../utils/diseaseAnalysisService';

export default function useDiseaseAnalysis(type, navigation) {
  const controllerRef = useRef(null);
  const [loading, setLoading] = useState(false);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  const analyze = useCallback(async (asset) => {
    const validationError = validateAnalysisImage(asset);
    if (validationError) throw new Error(validationError);

    const token = await getToken();
    if (!await ensureGuestAnalysisAllowance(navigation)) {
      const error = new Error('Guest analysis limit reached.');
      error.code = 'GUEST_ANALYSIS_LIMIT';
      throw error;
    }

    cancel();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);

    try {
      const result = type === 'leaf'
        ? await analyzeLeafImage({ asset, signal: controller.signal })
        : await analyzeBungaImage({ asset, signal: controller.signal });

      if (result.success !== false) {
        if (token) {
          if (result.saved !== false) await cacheAnalysisHistory(type, result);
        } else {
          await recordGuestAnalysis();
        }
      }
      return result;
    } catch (error) {
      if (token && error?.name !== 'CanceledError' && error?.name !== 'AbortError') {
        await queueFailedAnalysis(type, asset);
      }
      throw error;
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setLoading(false);
    }
  }, [cancel, navigation, type]);

  useEffect(() => cancel, [cancel]);

  return { analyze, cancel, loading };
}

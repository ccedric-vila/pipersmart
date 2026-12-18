import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { WebView } from 'react-native-webview';
import prepareLeafModelAssets from '../../../ml/prepareLeafModelAssets';
import { prepareAnalysisImage } from '../../../utils/diseaseAnalysisService';

export default function OnnxWasmPocScreen() {
  const webViewRef = useRef(null);
  const requestIdRef = useRef(null);
  const [assets, setAssets] = useState(null);
  const [image, setImage] = useState(null);
  const [runtimeReady, setRuntimeReady] = useState(false);
  const [status, setStatus] = useState('Preparing local model and WebAssembly runtime...');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    prepareLeafModelAssets()
      .then((preparedAssets) => {
        if (active) setAssets(preparedAssets);
      })
      .catch((prepareError) => {
        if (!active) return;
        setError(prepareError.message);
        setStatus('Could not prepare local ML assets.');
      });

    return () => {
      active = false;
    };
  }, []);

  const onWebViewMessage = (event) => {
    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch (parseError) {
      setError(`Invalid response from local ML runtime: ${parseError.message}`);
      setBusy(false);
      return;
    }

    if (message.type === 'ready') {
      setRuntimeReady(true);
      setStatus(`Local model ready (${message.input} → ${message.output}).`);
      setError(null);
      return;
    }
    if (message.type === 'error') {
      setRuntimeReady(false);
      setStatus('Local ML runtime failed.');
      setError(message.error || 'Local inference failed.');
      setBusy(false);
      requestIdRef.current = null;
      return;
    }
    if (message.type === 'result' && message.requestId === requestIdRef.current) {
      setResult(message.result);
      setBusy(false);
      setError(null);
      requestIdRef.current = null;
    }
  };

  const selectImage = async () => {
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({ quality: 1 });
      if (selection.canceled) return;

      const selectedAsset = selection.assets?.[0];
      if (!selectedAsset?.uri) {
        throw new Error('The image picker did not return an image.');
      }

      const preparedImage = await prepareAnalysisImage(selectedAsset);
      setImage(preparedImage);
      setResult(null);
      setError(null);
    } catch (selectionError) {
      setError(selectionError.message || 'Could not select the image.');
    }
  };

  const analyzeLocally = async () => {
    if (!runtimeReady || !image?.uri || !webViewRef.current || busy) return;

    try {
      setBusy(true);
      setError(null);
      setResult(null);
      const imageBase64 = await FileSystem.readAsStringAsync(image.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const requestId = String(Date.now());
      requestIdRef.current = requestId;
      webViewRef.current.injectJavaScript(
        `window.runLeafPrediction(${JSON.stringify(requestId)},${JSON.stringify(imageBase64)});true;`,
      );
    } catch (analysisError) {
      setBusy(false);
      requestIdRef.current = null;
      setError(analysisError.message || 'Could not start local analysis.');
    }
  };

  return (
    <AppSafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText style={styles.title}>Expo Go local ML proof</AppText>
        <AppText style={styles.description}>
          This test runs the leaf model in the phone WebView. It does not call a prediction endpoint.
        </AppText>

        <AppView style={styles.runtime}>
          {!assets && <ActivityIndicator color="#0E3B2E" />}
          <AppText style={styles.status}>{status}</AppText>
        </AppView>

        {assets && (
          <WebView
            ref={webViewRef}
            source={{ uri: assets.htmlUri }}
            onMessage={onWebViewMessage}
            onError={(event) => setError(event.nativeEvent.description || 'The local ML page failed to load.')}
            javaScriptEnabled
            allowFileAccess
            allowFileAccessFromFileURLs
            allowUniversalAccessFromFileURLs
            allowingReadAccessToURL={assets.directoryUri}
            originWhitelist={['*']}
            style={styles.webView}
          />
        )}

        <AppTouchableOpacity style={styles.button} onPress={selectImage} disabled={!assets || busy}>
          <AppText style={styles.buttonText}>Choose leaf image</AppText>
        </AppTouchableOpacity>

        {image && (
          <AppText style={styles.imageName} numberOfLines={1}>
            Selected: {image.name}
          </AppText>
        )}

        <AppTouchableOpacity
          style={[styles.button, (!image || !runtimeReady || busy) && styles.disabledButton]}
          onPress={analyzeLocally}
          disabled={!image || !runtimeReady || busy}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <AppText style={styles.buttonText}>Analyze on this device</AppText>
          )}
        </AppTouchableOpacity>

        {error && <AppText style={styles.error}>{error}</AppText>}
        {result && (
          <AppView style={styles.result}>
            <AppText style={styles.resultTitle}>Local prediction</AppText>
            <AppText style={styles.resultText}>Disease: {result.disease}</AppText>
            <AppText style={styles.resultText}>Confidence: {result.confidence}%</AppText>
            <AppText style={styles.resultText}>Time: {result.processingTime} ms</AppText>
            <AppText style={styles.resultText}>
              Detections: {result.detections?.length || 0}
            </AppText>
          </AppView>
        )}
      </ScrollView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F7F4',
  },
  content: {
    padding: 20,
    gap: 14,
  },
  title: {
    color: '#0E3B2E',
    fontSize: 22,
    fontWeight: '700',
  },
  description: {
    color: '#52635B',
    fontSize: 15,
    lineHeight: 21,
  },
  runtime: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  status: {
    flex: 1,
    color: '#0E3B2E',
    fontSize: 14,
  },
  webView: {
    height: 2,
    width: 2,
    opacity: 0,
  },
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#0E3B2E',
    paddingHorizontal: 16,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  imageName: {
    color: '#52635B',
    fontSize: 13,
  },
  error: {
    color: '#B42318',
    fontSize: 14,
  },
  result: {
    gap: 6,
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  resultTitle: {
    color: '#0E3B2E',
    fontSize: 17,
    fontWeight: '700',
  },
  resultText: {
    color: '#26372F',
    fontSize: 14,
  },
});

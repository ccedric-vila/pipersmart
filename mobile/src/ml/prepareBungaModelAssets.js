import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';

const MODEL_DIRECTORY = `${FileSystem.documentDirectory}pipersmart-ml/bunga-v2/`;

const ASSETS = [
  { name: 'bunga.html', module: require('../../assets/ml/bunga.html') },
  { name: 'ort.min.js', module: require('../../assets/ml/ort.min.mljs') },
  { name: 'ort-wasm-simd-threaded.mjs', module: require('../../assets/ml/ort-wasm-simd-threaded.mlmjs') },
  { name: 'ort-wasm-simd-threaded.wasm', module: require('../../assets/ml/ort-wasm-simd-threaded.wasm') },
  { name: 'bunga.onnx', module: require('../../assets/ml/bunga.onnx') },
  { name: 'variant.onnx', module: require('../../assets/ml/variant.onnx') },
];

export default async function prepareBungaModelAssets() {
  if (!FileSystem.documentDirectory) {
    throw new Error('Local app storage is unavailable.');
  }

  await FileSystem.makeDirectoryAsync(MODEL_DIRECTORY, { intermediates: true });

  for (const assetDefinition of ASSETS) {
    const destination = `${MODEL_DIRECTORY}${assetDefinition.name}`;
    const destinationInfo = await FileSystem.getInfoAsync(destination);
    const refreshAsset = assetDefinition.name === 'bunga.html';
    if (destinationInfo.exists && !refreshAsset) continue;

    const asset = Asset.fromModule(assetDefinition.module);
    await asset.downloadAsync();
    const source = asset.localUri || asset.uri;
    if (!source) {
      throw new Error(`Could not load the bundled ${assetDefinition.name} asset.`);
    }

    if (destinationInfo.exists) {
      await FileSystem.deleteAsync(destination, { idempotent: true });
    }
    await FileSystem.copyAsync({ from: source, to: destination });
  }

  return {
    directoryUri: MODEL_DIRECTORY,
    htmlUri: `${MODEL_DIRECTORY}bunga.html`,
  };
}

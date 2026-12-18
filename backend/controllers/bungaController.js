const BungaAnalysis = require('../models/BungaAnalysis');
const path = require('path');
const fs = require('fs');
const { uploadToCloudinary } = require('../utils/Cloudinary');
const predictBunga = require('../utils/bungaInference');

const PEPPERCORN_CLASSES = new Set([
  '0-A', '0-B', '0-C',
  '100-A', '100-B', '100-C',
  '20-A', '20-B', '20-C',
  '40-A', '40-B', '40-C',
  '60-A', '60-B', '60-C',
  '80-A', '80-B', '80-C'
]);
const VARIANT_CLASSES = new Set(['TAGALOG', 'TAIWAN']);

const createValidationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

// Helper to normalize health_class input to a, b, c, d
const normalizeHealthClass = (rawHealthClass, rawClassStr) => {
  if (rawHealthClass !== undefined && rawHealthClass !== null && rawHealthClass !== '') {
    const directMatch = String(rawHealthClass).toLowerCase().match(/[a-d]/);
    return directMatch ? directMatch[0] : null;
  }
  if (rawClassStr) {
    const match = String(rawClassStr).match(/class\s*[A-D]\s*[-_ ]\s*([a-d])/i);
    if (match) return match[1].toLowerCase();
  }
  return null;
};

// Helper to normalize ripeness to Ripe / Unripe / Rotten
const normalizeRipeness = (rawRipeness, rawClassStr) => {
  if (rawRipeness !== undefined && rawRipeness !== null && rawRipeness !== '') {
    const norm = String(rawRipeness).toLowerCase().trim();
    if (norm === 'ripe') return 'Ripe';
    if (norm === 'unripe') return 'Unripe';
    if (norm === 'rotten') return 'Rotten';
  }
  if (rawClassStr) {
    const match = String(rawClassStr).match(/class\s*([A-D])\s*[-_ ]\s*[a-d]/i);
    if (match) {
      const letter = match[1].toUpperCase();
      return (letter === 'A' || letter === 'B') ? 'Ripe' : 'Unripe';
    }
  }
  return null;
};

const shouldSaveResult = (req) => {
  const raw = req.query?.save ?? req.body?.save ?? req.headers['x-save'];
  if (raw === undefined || raw === null || raw === '') return true;
  const normalized = String(raw).toLowerCase().trim();
  return !['false', '0', 'no', 'off'].includes(normalized);
};

const computeMarketGrade = (ripenessRaw, healthClassRaw) => {
  const ripeness = ripenessRaw ? String(ripenessRaw).toLowerCase() : '';
  const health = healthClassRaw ? String(healthClassRaw).toLowerCase().match(/[a-d]/)?.[0] : '';

  if (!ripeness) return 'Unknown';
  if (ripeness === 'rotten') return 'Reject';
  if (!health) return 'Unknown';

  // Frontend-aligned rules
  if (ripeness === 'ripe') {
    if (health === 'a') return 'Premium';
    if (health === 'b') return 'Standard';
    return 'Commercial';
  }
  if (ripeness === 'unripe') {
    if (health === 'a' || health === 'b') return 'Standard';
    return 'Commercial';
  }
  return 'Unknown';
};

const computePeppercornQualityGrade = (rawClass) => {
  const match = String(rawClass || '').trim().match(/^(0|20|40|60|80|100)-([ABC])$/);
  if (!match) return null;

  const ripenessLevel = Number(match[1]);
  const healthClass = match[2];
  if (healthClass === 'C' || ripenessLevel <= 40) return 'Commercial';
  if (ripenessLevel === 60) return 'Standard';
  if (healthClass === 'A') return 'Premium';
  return 'Standard';
};

const getDetectionVariant = (detection) => {
  if (detection.variant === undefined || detection.variant === null) {
    return { variantClass: null, variantConfidence: null };
  }
  if (typeof detection.variant !== 'object' || Array.isArray(detection.variant)) {
    throw createValidationError('Variety result must include a valid class and confidence');
  }

  const variantClass = String(detection.variant.class || '').trim();
  const variantConfidence = Number(detection.variant.confidence);
  if (
    !VARIANT_CLASSES.has(variantClass)
    || !Number.isFinite(variantConfidence)
    || variantConfidence < 0
    || variantConfidence > 100
  ) {
    throw createValidationError('Variety result must include a valid class and confidence');
  }
  return { variantClass, variantConfidence };
};

const getDetectionAnalysis = (detection) => {
  const rawClass = String(detection.class || '').trim();
  const confidence = Number(detection.confidence);

  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 100) {
    throw createValidationError('Each selected detection must have confidence between 0 and 100');
  }

  const variant = getDetectionVariant(detection);
  if (PEPPERCORN_CLASSES.has(rawClass)) {
    return {
      className: rawClass,
      ripeness: null,
      ripenessPercentage: null,
      healthClass: null,
      healthPercentage: null,
      confidence,
      marketGrade: computePeppercornQualityGrade(rawClass),
      ...variant
    };
  }

  if (/^rotten$/i.test(rawClass)) {
    return {
      className: 'Rotten',
      ripeness: 'Rotten',
      ripenessPercentage: 0,
      healthClass: null,
      healthPercentage: 0,
      confidence,
      marketGrade: 'Reject',
      ...variant
    };
  }

  const classMatch = rawClass.match(/^(?:Class\s*)?([A-D])[-_]([a-d])$/i);
  if (!classMatch) {
    throw createValidationError(`Unsupported bunga class: ${rawClass || 'empty'}`);
  }

  const ripenessLetter = classMatch[1].toUpperCase();
  const healthClass = classMatch[2].toLowerCase();
  const ripenessRange = {
    A: [76, 100],
    B: [51, 75],
    C: [26, 50],
    D: [0, 25]
  }[ripenessLetter];
  const healthRange = {
    a: [76, 100],
    b: [51, 75],
    c: [26, 50],
    d: [0, 25]
  }[healthClass];
  const ripeness = ripenessLetter === 'A' || ripenessLetter === 'B' ? 'Ripe' : 'Unripe';
  const ripenessPercentage = Math.round(
    (ripenessRange[0] + (confidence / 100) * (ripenessRange[1] - ripenessRange[0])) * 10
  ) / 10;
  const healthPercentage = Math.round(
    (healthRange[0] + (confidence / 100) * (healthRange[1] - healthRange[0])) * 10
  ) / 10;

  return {
    className: `Class ${ripenessLetter}-${healthClass}`,
    ripeness,
    ripenessPercentage,
    healthClass,
    healthPercentage,
    confidence,
    marketGrade: computeMarketGrade(ripeness, healthClass),
    ...variant
  };
};

/**
 * Analyze Bunga Image
 * - Runs Python script
 * - Uploads to Cloudinary
 * - Saves to DB
 */
exports.analyzeBunga = async (req, res) => {
  const startTime = Date.now();
  const requestedId = req.get('x-request-id');
  const requestId = requestedId && /^[A-Za-z0-9_-]{1,80}$/.test(requestedId)
    ? requestedId
    : `bunga_${Date.now()}`;
  const shouldSave = Boolean(req.user) && shouldSaveResult(req);

  try {
    if (!req.file) {
      console.error(`❌ [${requestId}] IMAGE RECEPTION FAILED - No image file provided`);
      return res.status(400).json({
        success: false,
        error: 'No image provided',
        requestId
      });
    }

    // ✅ CONFIRM IMAGE RECEIVED
    const platformHeader =
      req.headers['x-platform'] ||
      req.headers['x-device-platform'] ||
      req.headers['x-device'] ||
      req.body?.platform ||
      req.body?.device;
    const userAgent = req.headers['user-agent'] || 'unknown';
    const uaLower = userAgent.toLowerCase();
    const platform =
      (platformHeader && String(platformHeader)) ||
      (uaLower.includes('android') ? 'Android' :
       uaLower.includes('iphone') ? 'iOS' :
       uaLower.includes('ipad') ? 'iOS' :
       'Android');
    
    console.log(`\n🟢 [${requestId}] NEW BUNGA RIPENESS PREDICTION REQUEST RECEIVED`);
    console.log(`   ⏰ Timestamp: ${new Date().toISOString()}`);
    console.log(`   📱 Platform: ${platform}`);
    console.log(`   👤 User ID: ${req.user?._id || 'guest'}`);
    console.log(`✅ [${requestId}] IMAGE RECEIVED BY BACKEND`);
    console.log(`   📸 Filename: ${req.file.originalname}`);
    console.log(`   📦 File size: ${req.file.size} bytes (${(req.file.size / 1024).toFixed(2)} KB)`);
    console.log(`   📋 MIME type: ${req.file.mimetype}`);
    console.log(`   🔍 Buffer size: ${req.file.buffer.length} bytes`);
    console.log(`   📱 Device: ${platform}`);
    console.log(`   📍 Request ID: ${requestId}`);

    // 1. Save Temp File
    const tempDir = path.join(__dirname, '../temp');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    
    const tempImagePath = path.join(tempDir, `${requestId}.jpg`);
    fs.writeFileSync(tempImagePath, req.file.buffer);

    console.log(`💾 [${requestId}] IMAGE SAVED TO TEMPORARY STORAGE`);
    console.log(`   📁 Temp path: ${tempImagePath}`);

    // 2. Run Python Script
    const unifiedModelPath = path.join(__dirname, '../ml_models/bunga/train/weights/best.pt');
    let result;
    let inferenceDurationMs = 0;
    try {
      console.log(`🤖 [${requestId}] ANALYSIS STARTED`);
      const inferenceStart = Date.now();
      result = await predictBunga(tempImagePath, unifiedModelPath);
      inferenceDurationMs = Date.now() - inferenceStart;
    } finally {
      try {
        fs.unlinkSync(tempImagePath);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          console.error(`❌ [${requestId}] Failed to delete temporary image:`, cleanupError.message);
        }
      }
    }

    // ✅ PYTHON PROCESSING COMPLETE
    console.log(`🐍 [${requestId}] PYTHON PROCESSING COMPLETED`);
    console.log(`   🎯 Ripeness: ${result.ripeness}`);
    console.log(`   📊 Ripeness %: ${result.ripeness_percentage}%`);
    console.log(`   🎯 Health Class: ${result.health_class}`);
    console.log(`   📊 Health %: ${result.health_percentage}%`);
    console.log(`   📈 Confidence: ${result.confidence}%`);

    const duration = Date.now() - startTime;

    const normalizedRipeness = normalizeRipeness(result.ripeness, result.class);
    const normalizedHealthClass = normalizeHealthClass(result.health_class, result.class);

    const computedMarketGrade = (result.success && normalizedRipeness)
      ? computeMarketGrade(normalizedRipeness, normalizedHealthClass)
      : null;

    // 3. If Valid Detection, Upload to Cloudinary & Save to DB
    let savedAnalysis = null;
    const persistenceStart = Date.now();
    if (shouldSave && result.success && result.ripeness) {
      try {
        console.log(`☁️ [${requestId}] UPLOADING TO CLOUDINARY...`);
        
        // Upload buffer directly to Cloudinary
        // Convert buffer to base64 data URI
        const b64 = Buffer.from(req.file.buffer).toString('base64');
        const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
        
        const uploadResult = await uploadToCloudinary(dataURI, 'pipersmart/bunga_scans');

        console.log(`☁️ [${requestId}] CLOUDINARY UPLOAD SUCCESSFUL`);
        console.log(`   🔗 Public ID: ${uploadResult.public_id}`);
        console.log(`   📍 URL: ${uploadResult.url}`);

        // Determine market grade based on ripeness and health_class
        const marketGrade = computedMarketGrade || 'Unknown';

        savedAnalysis = await BungaAnalysis.create({
          user: req.user._id,
          image: {
            public_id: uploadResult.public_id,
            url: uploadResult.url
          },
          results: {
            ripeness: normalizedRipeness || result.ripeness, // "Ripe", "Unripe", "Rotten"
            ripeness_percentage: result.ripeness_percentage,
            health_class: normalizedHealthClass,            // "a", "b", "c", "d"
            health_percentage: result.health_percentage,
            confidence: result.confidence,                  // 0-100
            market_grade: marketGrade
          },
          processingTime: duration
        });
        
        console.log(`💾 [${requestId}] SAVED TO DATABASE`);
        console.log(`   🔑 Analysis ID: ${savedAnalysis._id}`);
        console.log(`   🏷️ Market Grade: ${marketGrade}`);
        console.log(`   👤 User: ${req.user._id}`);
      } catch (uploadError) {
        console.error(`❌ [${requestId}] CLOUDINARY UPLOAD FAILED:`, uploadError.message);
        console.warn(`⚠️ [${requestId}] Result will be returned but NOT saved to history`);
        // We continue to return the result to the user even if history save fails
      }
    }
    const persistenceDurationMs = Date.now() - persistenceStart;
    const serverTotalDurationMs = Date.now() - startTime;

    // 4. Respond to Client
    console.log(`\n✅ [${requestId}] ANALYSIS RESULT READY`);
    console.log(`   ⏱️ Total processing time: ${duration}ms`);
    console.log(`   ⏱️ Inference: ${inferenceDurationMs}ms | Persistence: ${persistenceDurationMs}ms | Server total: ${serverTotalDurationMs}ms`);
    console.log(`   🔍 Result: ${result.ripeness} | Health: ${result.health_class} | Confidence: ${result.confidence}%`);
    console.log(`   💾 Saved to DB: ${savedAnalysis ? '✅ YES' : '❌ NO'}`);
    console.log(`   🏷️ Market Grade: ${savedAnalysis ? savedAnalysis.results.market_grade : 'NOT SAVED'}`);

    res.on('finish', () => {
      console.log(`📤 [${requestId}] RESPONSE SENT TO MOBILE (HTTP ${res.statusCode})`);
    });

    res.status(200).json({
      success: true,
      ...result,
      requestId,
      analysisId: savedAnalysis ? savedAnalysis._id : null,
      market_grade: savedAnalysis ? savedAnalysis.results.market_grade : computedMarketGrade,
      saved: !!savedAnalysis,
      processingTime: duration,
      timings: {
        inferenceMs: inferenceDurationMs,
        persistenceMs: persistenceDurationMs,
        serverTotalMs: serverTotalDurationMs
      }
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`❌ [${requestId}] ANALYSIS ERROR (${duration}ms):`, error.message);
    res.status(500).json({
      success: false,
      error: error.message || 'Analysis failed',
      requestId
    });
  }
};

/**
 * Save Bunga Analysis Result (no inference)
 */
exports.saveBungaAnalysis = async (req, res) => {
  const startTime = Date.now();
  const requestId = `bunga_save_${Date.now()}`;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No image provided',
        requestId
      });
    }

    const ripeness = normalizeRipeness(req.body?.ripeness, req.body?.class);
    const rawHealthClass = req.body?.health_class;
    let healthClass = normalizeHealthClass(rawHealthClass, req.body?.class);
    let ripenessPercentage = Number(req.body?.ripeness_percentage) || 0;
    let healthPercentage = Number(req.body?.health_percentage) || 0;
    const confidence = Number(req.body?.confidence) || 0;
    const processingTime = Number(req.body?.processingTime) || 0;

    if (!ripeness) {
      return res.status(400).json({
        success: false,
        error: 'Missing ripeness',
        requestId
      });
    }

    console.log(`💾 [${requestId}] Saving bunga analysis without inference`);

    const b64 = Buffer.from(req.file.buffer).toString('base64');
    const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
    const uploadResult = await uploadToCloudinary(dataURI, 'pipersmart/bunga_scans');

    if (ripeness === 'Rotten') {
      healthClass = null;
      healthPercentage = 0;
      ripenessPercentage = 0;
    }

    const marketGrade = computeMarketGrade(ripeness, healthClass);

    const savedAnalysis = await BungaAnalysis.create({
      user: req.user._id,
      image: {
        public_id: uploadResult.public_id,
        url: uploadResult.url
      },
      results: {
        ripeness,
        ripeness_percentage: ripenessPercentage,
        health_class: healthClass,
        health_percentage: healthPercentage,
        confidence,
        market_grade: marketGrade
      },
      processingTime
    });

    const duration = Date.now() - startTime;

    res.status(200).json({
      success: true,
      analysisId: savedAnalysis._id,
      market_grade: marketGrade,
      processingTime: duration
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`❌ [${requestId}] Save error (${duration}ms):`, error.message);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to save analysis',
      requestId
    });
  }
};

/**
 * Save individually selected detections from a single analyzed image.
 */
exports.saveSelectedBungaDetections = async (req, res) => {
  const requestId = `bunga_selected_save_${Date.now()}`;
  const startTime = Date.now();

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No image provided',
        requestId
      });
    }

    let selectedDetections;
    try {
      selectedDetections = JSON.parse(req.body?.selectedDetections || '');
    } catch (parseError) {
      return res.status(400).json({
        success: false,
        error: 'Selected detections must be valid JSON',
        requestId
      });
    }

    if (!Array.isArray(selectedDetections) || selectedDetections.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Select at least one bunga to save',
        requestId
      });
    }
    if (selectedDetections.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'A maximum of 100 detections can be saved at once',
        requestId
      });
    }
    const processingTime = req.body?.processingTime === undefined
      ? 0
      : Number(req.body.processingTime);
    if (!Number.isFinite(processingTime) || processingTime < 0) {
      return res.status(400).json({
        success: false,
        error: 'Processing time must be a non-negative number',
        requestId
      });
    }

    const records = selectedDetections.map((detection) => {
      if (!detection || !Array.isArray(detection.bbox) || detection.bbox.length !== 4) {
        throw createValidationError('Each selected detection must include a valid bounding box');
      }

      const bbox = detection.bbox.map(Number);
      if (
        !detection.bbox.every((coordinate) => typeof coordinate === 'number' && Number.isFinite(coordinate))
        || bbox[0] < 0
        || bbox[1] < 0
        || bbox[2] <= bbox[0]
        || bbox[3] <= bbox[1]
      ) {
        throw createValidationError('Each selected detection must include valid bounding-box coordinates');
      }

      const analysis = getDetectionAnalysis(detection);
      return {
        analysis,
        bbox
      };
    });

    const dataURI = `data:${req.file.mimetype};base64,${Buffer.from(req.file.buffer).toString('base64')}`;
    const uploadResult = await uploadToCloudinary(dataURI, 'pipersmart/bunga_scans');
    const image = {
      public_id: uploadResult.public_id,
      url: uploadResult.url
    };

    const savedAnalyses = await BungaAnalysis.insertMany(records.map(({ analysis, bbox }) => ({
      user: req.user._id,
      image,
      results: {
        class: analysis.className,
        ripeness: analysis.ripeness,
        ripeness_percentage: analysis.ripenessPercentage,
        health_class: analysis.healthClass,
        health_percentage: analysis.healthPercentage,
        confidence: analysis.confidence,
        market_grade: analysis.marketGrade,
        variant_class: analysis.variantClass,
        variant_confidence: analysis.variantConfidence,
        bbox
      },
      processingTime
    })));

    console.log(
      `✅ [${requestId}] Saved ${savedAnalyses.length} selected bunga detections for user ${req.user._id}`
    );
    return res.status(200).json({
      success: true,
      requestId,
      savedCount: savedAnalyses.length,
      analyses: savedAnalyses.map((analysis, index) => ({
        analysisId: analysis._id,
        class: records[index].analysis.className,
        bbox: records[index].bbox
      })),
      processingTime: Date.now() - startTime
    });
  } catch (error) {
    console.error(`❌ [${requestId}] Selected bunga save failed:`, error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      error: error.message || 'Failed to save selected bunga detections',
      requestId
    });
  }
};

/**
 * Get User's Scan History
 */
exports.getHistory = async (req, res) => {
  try {
    const history = await BungaAnalysis.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50); // Limit to last 50 scans

    res.status(200).json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch history'
    });
  }
};

/**
 * Delete a Bunga Analysis Record
 */
exports.deleteBungaAnalysis = async (req, res) => {
  try {
    const { analysisId } = req.params;
    const userId = req.user._id;

    // Find the analysis record
    const analysis = await BungaAnalysis.findById(analysisId);

    if (!analysis) {
      return res.status(404).json({
        success: false,
        error: 'Analysis record not found'
      });
    }

    // Verify ownership - user can only delete their own records
    if (analysis.user.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized: You can only delete your own analysis records'
      });
    }

    // Delete the record
    await BungaAnalysis.findByIdAndDelete(analysisId);

    console.log(`✅ Deleted bunga analysis: ${analysisId}`);

    res.status(200).json({
      success: true,
      message: 'Analysis record deleted successfully',
      analysisId
    });
  } catch (error) {
    console.error('❌ Error deleting bunga analysis:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to delete analysis record'
    });
  }
};

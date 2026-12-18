const LeafAnalysis = require('../models/LeafAnalysis');
const path = require('path');
const fs = require('fs');
const { uploadToCloudinary } = require('../utils/Cloudinary');
const axios = require('axios');
const predictLeaf = require('../utils/leafInference');

const shouldSaveResult = (req) => {
  const raw = req.query?.save ?? req.body?.save ?? req.headers['x-save'];
  if (raw === undefined || raw === null || raw === '') return true;
  const normalized = String(raw).toLowerCase().trim();
  return !['false', '0', 'no', 'off'].includes(normalized);
};

/**
 * Analyze Leaf Image
 * - Runs Python script
 * - Uploads to Cloudinary
 * - Saves to DB
 */
exports.analyzeLeaf = async (req, res) => {
  const startTime = Date.now();
  const requestId = req.query.requestId || req.body.requestId || `leaf_${Date.now()}`;
  const shouldSave = Boolean(req.user) && shouldSaveResult(req);

  console.log(`\n🟢 [${requestId}] NEW LEAF DISEASE PREDICTION REQUEST RECEIVED`);

  try {
    if (!req.file) {
      console.error(`❌ [${requestId}] No image file provided`);
      return res.status(400).json({
        success: false,
        error: 'No image provided. Please upload an image.',
        requestId
      });
    }

    console.log(`📸 [${requestId}] Image received: ${req.file.originalname} (${req.file.size} bytes)`);

    // 1. Save Temp File
    const tempDir = path.join(__dirname, '../temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const tempImagePath = path.join(tempDir, `${requestId}.jpg`);
    fs.writeFileSync(tempImagePath, req.file.buffer);
    
    console.log(`💾 [${requestId}] Temp file saved: ${tempImagePath}`);

    // Keep the Python process and YOLO model warm between requests.
    const modelPath = path.join(__dirname, '../ml_models/leaf/train/weights/best.pt');
    const result = await predictLeaf(tempImagePath, modelPath);

    // Clean up temp file (local)
    // We do this AFTER getting result (either way) but BEFORE uploading?
    // Wait, we need the file for Cloudinary!
    // So we delete it at the very end.

    if (result.error) {
      const duration = Date.now() - startTime;
      console.log(`⚠️ [${requestId}] Leaf prediction failed (took ${duration}ms):`, result.error);
      
      // Cleanup
      try { if (fs.existsSync(tempImagePath)) fs.unlinkSync(tempImagePath); } catch(e) {}
      
      return res.status(200).json({
        success: false,
        error: result.error,
        processingTime: duration,
        requestId
      });
    }

    const duration = Date.now() - startTime;
    console.log(`✅ [${requestId}] Leaf prediction completed in ${duration}ms`);
    console.log(`📊 [${requestId}] Result: ${result.disease} (${result.confidence}%)`);

    // 3. If Valid Detection, Upload to Cloudinary & Save to DB
    let savedAnalysis = null;
    if (shouldSave && result.success && result.disease) {
      try {
        console.log(`☁️ [${requestId}] Uploading evidence to Cloudinary...`);
        
        // Convert buffer to base64 data URI
        const b64 = Buffer.from(req.file.buffer).toString('base64');
        const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
        
        const uploadResult = await uploadToCloudinary(dataURI, 'pipersmart/leaf_scans');

        // Save to DB
        savedAnalysis = await LeafAnalysis.create({
          user: req.user._id,
          image: {
            public_id: uploadResult.public_id,
            url: uploadResult.url
          },
          results: {
            disease: result.disease,
            confidence: result.confidence,
            detections: result.detections || []
          },
          processingTime: duration
        });
        
        console.log(`💾 [${requestId}] Saved analysis to DB: ${savedAnalysis._id}`);
      } catch (uploadError) {
        console.error(`⚠️ [${requestId}] Cloudinary/DB Save Failed:`, uploadError.message);
        // We continue to return the result to the user even if history save fails
      }
    }
    
    // Final Cleanup
    try { if (fs.existsSync(tempImagePath)) fs.unlinkSync(tempImagePath); } catch(e) {}
    
    res.status(200).json({
      success: true,
      processingTime: duration,
      requestId,
      analysisId: savedAnalysis ? savedAnalysis._id : null,
      saved: !!savedAnalysis,
      ...result
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`❌ [${requestId}] Prediction error (${duration}ms):`, error.message);

    // Try to clean up temp file if it exists
    try {
        const tempDir = path.join(__dirname, '../temp');
        const tempImagePath = path.join(tempDir, `${requestId}.jpg`);
        if (fs.existsSync(tempImagePath)) {
          fs.unlinkSync(tempImagePath);
        }
    } catch (e) {}

    res.status(500).json({
      success: false,
      error: error.message || 'Failed to analyze image. Please try again.',
      requestId,
      processingTime: duration
    });
  }
};

/**
 * Save Leaf Analysis Result (no inference)
 */
exports.saveLeafAnalysis = async (req, res) => {
  const startTime = Date.now();
  const requestId = `leaf_save_${Date.now()}`;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No image provided',
        requestId
      });
    }

    const disease = req.body?.disease;
    const confidence = Number(req.body?.confidence) || 0;
    const processingTime = Number(req.body?.processingTime) || 0;
    let detections = [];

    if (req.body?.detections) {
      try {
        detections = typeof req.body.detections === 'string'
          ? JSON.parse(req.body.detections)
          : req.body.detections;
      } catch (e) {
        detections = [];
      }
    }

    if (!disease) {
      return res.status(400).json({
        success: false,
        error: 'Missing disease',
        requestId
      });
    }

    console.log(`💾 [${requestId}] Saving leaf analysis without inference`);

    const b64 = Buffer.from(req.file.buffer).toString('base64');
    const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
    const uploadResult = await uploadToCloudinary(dataURI, 'pipersmart/leaf_scans');

    const savedAnalysis = await LeafAnalysis.create({
      user: req.user._id,
      image: {
        public_id: uploadResult.public_id,
        url: uploadResult.url
      },
      results: {
        disease,
        confidence,
        detections: Array.isArray(detections) ? detections : []
      },
      processingTime
    });

    const duration = Date.now() - startTime;

    res.status(200).json({
      success: true,
      analysisId: savedAnalysis._id,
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
 * Get User's Leaf Scan History
 */
exports.getLeafHistory = async (req, res) => {
  try {
    const history = await LeafAnalysis.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50); // Limit to last 50 scans

    res.status(200).json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    console.error('❌ Failed to fetch leaf history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch history'
    });
  }
};

/**
 * Delete a Leaf Analysis Record
 */
exports.deleteLeafAnalysis = async (req, res) => {
  try {
    const { analysisId } = req.params;
    const userId = req.user._id;

    // Find the analysis record
    const analysis = await LeafAnalysis.findById(analysisId);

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
    await LeafAnalysis.findByIdAndDelete(analysisId);

    console.log(`✅ Deleted leaf analysis: ${analysisId}`);

    res.status(200).json({
      success: true,
      message: 'Analysis record deleted successfully',
      analysisId
    });
  } catch (error) {
    console.error('❌ Error deleting leaf analysis:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to delete analysis record'
    });
  }
};

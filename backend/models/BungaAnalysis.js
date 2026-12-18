const mongoose = require('mongoose');

const bungaAnalysisSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  image: {
    public_id: {
      type: String,
      required: true
    },
    url: {
      type: String,
      required: true
    }
  },
  results: {
    class: {
      type: String,
      default: null
    },
    bbox: {
      type: [Number],
      default: undefined
    },
    // Ripeness: "Ripe", "Unripe", "Rotten"
    ripeness: {
      type: String,
      enum: ['Ripe', 'Unripe', 'Rotten', null],
      default: null
    },
    ripeness_percentage: {
      type: Number,
      default: 0
    },

    // Health Class: "a", "b", "c", "d"
    health_class: {
      type: String,
      enum: ['a', 'b', 'c', 'd', null],
      default: null
    },
    health_percentage: {
      type: Number,
      default: 0
    },

    // Detection Confidence: 0-100
    confidence: {
      type: Number,
      default: 0
    },

    // Market Grade Calculation (Stored for easy reporting)
    market_grade: {
      type: String,
      enum: ['Premium', 'Standard', 'Commercial', 'Reject', 'Unknown'],
      default: 'Unknown'
    },
    variant_class: {
      type: String,
      enum: ['TAGALOG', 'TAIWAN', null],
      default: null
    },
    variant_confidence: {
      type: Number,
      min: 0,
      max: 100,
      default: null
    }
  },
  processingTime: {
    type: Number, // in ms
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('BungaAnalysis', bungaAnalysisSchema);

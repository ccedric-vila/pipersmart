const mongoose = require('mongoose');

const marketplaceListingSchema = new mongoose.Schema({
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1500
  },
  category: {
    type: String,
    required: true,
    enum: ['black-pepper', 'peppercorn', 'seedlings', 'farming-supplies', 'equipment', 'services', 'other']
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  priceUnit: {
    type: String,
    required: true,
    trim: true,
    maxlength: 30
  },
  quantity: {
    type: Number,
    required: true,
    min: 0
  },
  quantityUnit: {
    type: String,
    trim: true,
    maxlength: 30,
    default: ''
  },
  location: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120
  },
  image: {
    public_id: { type: String, default: '' },
    url: { type: String, default: '' }
  },
  images: {
    type: [{
      public_id: { type: String, required: true },
      url: { type: String, required: true }
    }],
    default: []
  },
  status: {
    type: String,
    enum: ['available', 'sold', 'inactive'],
    default: 'available',
    index: true
  }
}, { timestamps: true });

marketplaceListingSchema.index({ seller: 1, createdAt: -1 });

module.exports = mongoose.model('MarketplaceListing', marketplaceListingSchema);

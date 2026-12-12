const mongoose = require('mongoose');

const marketplaceTransactionSchema = new mongoose.Schema({
  chatId: {
    type: String,
    required: true,
    index: true,
  },
  buyer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  listing: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MarketplaceListing',
    required: true,
  },
  listingTitle: {
    type: String,
    required: true,
  },
  priceUnit: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 0.000001,
  },
  listingAutoMarkedSold: {
    type: Boolean,
    select: false,
  },
  status: {
    type: String,
    enum: [
      'awaiting_buyer_confirmation',
      'completed',
      'declined',
      'cancelled',
    ],
    default: 'awaiting_buyer_confirmation',
    index: true,
  },
  buyerConfirmedAt: {
    type: Date,
    default: null,
  },
  cancelledAt: {
    type: Date,
    default: null,
  },
}, { timestamps: true });

marketplaceTransactionSchema.index({ chatId: 1, createdAt: -1 });

module.exports = mongoose.model('MarketplaceTransaction', marketplaceTransactionSchema);

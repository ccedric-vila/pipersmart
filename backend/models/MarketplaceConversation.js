const mongoose = require('mongoose');

const marketplaceConversationSchema = new mongoose.Schema({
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
}, { timestamps: true });

marketplaceConversationSchema.index({ buyer: 1, seller: 1 }, { unique: true });

module.exports = mongoose.model('MarketplaceConversation', marketplaceConversationSchema);

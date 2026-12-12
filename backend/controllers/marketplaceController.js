const fs = require('fs');
const mongoose = require('mongoose');
const MarketplaceListing = require('../models/MarketplaceListing');
const MarketplaceConversation = require('../models/MarketplaceConversation');
const MarketplaceTransaction = require('../models/MarketplaceTransaction');
const Message = require('../models/Message');
const { uploadToCloudinary, deleteFromCloudinary } = require('../utils/Cloudinary');

const listingCategories = ['black-pepper', 'peppercorn', 'seedlings', 'farming-supplies', 'equipment', 'services', 'other'];
const listingStatuses = ['available', 'sold', 'inactive'];
const priceUnitsByCategory = {
  'black-pepper': ['kg'],
  peppercorn: ['kg'],
  seedlings: ['kg'],
  'farming-supplies': ['pcs'],
  equipment: ['pcs'],
  services: ['hour', 'day'],
  other: ['kg', 'pcs']
};

const validateListingInput = (body) => {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const submittedCategory = typeof body.category === 'string' ? body.category : '';
  const category = submittedCategory === 'seedlings' ? 'peppercorn' : submittedCategory;
  const price = Number(body.price);
  const priceUnit = typeof body.priceUnit === 'string' ? body.priceUnit.trim() : '';
  const quantity = Number(body.quantity);
  const location = typeof body.location === 'string' ? body.location.trim() : '';

  if (!title || title.length > 100) {
    return { error: 'Title is required and must be 100 characters or fewer.' };
  }
  if (!description || description.length > 1500) {
    return { error: 'Description is required and must be 1,500 characters or fewer.' };
  }
  if (!listingCategories.includes(submittedCategory)) {
    return { error: 'Choose a valid listing category.' };
  }
  if (!Number.isFinite(price) || price < 0 || !priceUnitsByCategory[category]?.includes(priceUnit)) {
    return { error: 'Choose a valid price unit for the selected category.' };
  }
  if (!Number.isFinite(quantity) || quantity < 0) {
    return { error: 'Enter a valid available quantity.' };
  }
  if (!location || location.length > 120) {
    return { error: 'Location is required and must be 120 characters or fewer.' };
  }

  return {
    value: { title, description, category, price, priceUnit, quantity, location }
  };
};

const getListingImages = (listing) => {
  if (Array.isArray(listing.images) && listing.images.length) return listing.images;
  return listing.image?.url ? [listing.image] : [];
};

const removeTempFiles = async (files = []) => {
  await Promise.all(files.map(async (file) => {
    try {
      await fs.promises.unlink(file.path);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.warn('Could not remove marketplace upload temp file:', error.message);
      }
    }
  }));
};

const removeCloudinaryImages = async (images = []) => {
  const errors = [];
  for (const image of images) {
    if (!image?.public_id) continue;
    try {
      await deleteFromCloudinary(image.public_id);
    } catch (error) {
      errors.push(error);
    }
  }
  return errors;
};

const getConversationForChat = async (chatId, userId) => {
  if (typeof chatId !== 'string') return { error: 'Invalid marketplace chat.' };
  const participants = chatId.split('-');
  if (participants.length !== 2 || !participants.every((id) => mongoose.isValidObjectId(id))) {
    return { error: 'Invalid marketplace chat.' };
  }
  const currentUserId = userId.toString();
  if (!participants.includes(currentUserId)) {
    return { forbidden: true };
  }
  const [firstUserId, secondUserId] = participants.sort();
  const conversation = await MarketplaceConversation.findOne({
    $or: [
      { buyer: firstUserId, seller: secondUserId },
      { buyer: secondUserId, seller: firstUserId }
    ]
  });
  return conversation ? { conversation } : { missing: true };
};

const createTransactionChatMessage = async (transaction, senderId, content) => {
  try {
    await Message.create({
      chatId: transaction.chatId,
      sender: senderId,
      content,
    });
    return false;
  } catch (error) {
    console.error('Marketplace transaction updated, but its chat notification could not be created:', error);
    return true;
  }
};

exports.getMarketplaceTransactions = async (req, res) => {
  try {
    const access = await getConversationForChat(req.params.chatId, req.user._id);
    if (access.error) return res.status(400).json({ success: false, message: access.error });
    if (access.forbidden) return res.status(403).json({ success: false, message: 'You are not part of this conversation.' });
    if (access.missing) return res.status(404).json({ success: false, message: 'Marketplace conversation not found.' });

    const chatId = [
      access.conversation.buyer.toString(),
      access.conversation.seller.toString()
    ].sort().join('-');
    const transactions = await MarketplaceTransaction.find({
      chatId,
      listingAutoMarkedSold: { $exists: false },
    })
      .populate('listing', 'title price priceUnit')
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, transactions });
  } catch (error) {
    console.error('Could not fetch marketplace transactions:', error);
    return res.status(500).json({ success: false, message: 'Could not load transaction confirmations.' });
  }
};

exports.createMarketplaceTransaction = async (req, res) => {
  if (req.user?.role !== 'farmer') {
    return res.status(403).json({ success: false, message: 'Only the farmer can record a marketplace sale.' });
  }

  const quantity = Number(req.body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ success: false, message: 'Enter a quantity greater than zero.' });
  }
  if (!mongoose.isValidObjectId(req.body.listingId)) {
    return res.status(400).json({ success: false, message: 'Invalid marketplace listing.' });
  }

  try {
    const access = await getConversationForChat(req.params.chatId, req.user._id);
    if (access.error) return res.status(400).json({ success: false, message: access.error });
    if (access.forbidden) return res.status(403).json({ success: false, message: 'You are not part of this conversation.' });
    if (access.missing) return res.status(404).json({ success: false, message: 'Marketplace conversation not found.' });
    if (access.conversation.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the listing farmer can record this sale.' });
    }

    const listingId = req.body.listingId;
    if (access.conversation.listing.toString() !== listingId) {
      return res.status(400).json({ success: false, message: 'This listing is not the product linked to the conversation.' });
    }

    const listing = await MarketplaceListing.findOne(
      {
        _id: listingId,
        seller: req.user._id,
        status: 'available',
        quantity: { $gte: quantity },
      }
    );
    if (!listing) {
      return res.status(409).json({ success: false, message: 'The listing does not have enough available stock for that quantity.' });
    }

    const chatId = [
      access.conversation.buyer.toString(),
      access.conversation.seller.toString()
    ].sort().join('-');
    const transaction = await MarketplaceTransaction.create({
      chatId,
      buyer: access.conversation.buyer,
      seller: access.conversation.seller,
      listing: listingId,
      listingTitle: listing.title,
      priceUnit: listing.priceUnit,
      quantity,
    });
    const notificationWarning = await createTransactionChatMessage(
      transaction,
      req.user._id,
      `The farmer submitted sale details for ${quantity} ${listing.priceUnit} of "${listing.title}". Please confirm if the transaction is complete.`
    );
    return res.status(201).json({
      success: true,
      message: notificationWarning
        ? 'Sale details submitted, but the chat update could not be sent. Please inform the buyer in the chat.'
        : 'Sale details submitted. Stock will update after the buyer confirms.',
      notificationWarning,
      transaction,
    });
  } catch (error) {
    console.error('Could not create marketplace transaction:', error);
    return res.status(500).json({ success: false, message: 'Could not submit the transaction details.' });
  }
};

exports.confirmMarketplaceTransaction = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.transactionId)) {
    return res.status(400).json({ success: false, message: 'Invalid transaction.' });
  }
  if (typeof req.body.confirmed !== 'boolean') {
    return res.status(400).json({ success: false, message: 'Choose whether the transaction was completed successfully.' });
  }

  try {
    if (!req.body.confirmed) {
      const transaction = await MarketplaceTransaction.findOneAndUpdate(
        {
          _id: req.params.transactionId,
          buyer: req.user._id,
          status: 'awaiting_buyer_confirmation',
          listingAutoMarkedSold: { $exists: false },
        },
        { $set: { status: 'declined' } },
        { new: true }
      );
      if (!transaction) {
        return res.status(409).json({ success: false, message: 'This transaction is not waiting for your confirmation.' });
      }
      const notificationWarning = await createTransactionChatMessage(
        transaction,
        req.user._id,
        'Buyer did not confirm the transaction. Stock was not changed.'
      );
      return res.status(200).json({
        success: true,
        transaction,
        notificationWarning,
        message: notificationWarning ? 'Transaction updated, but the chat notification could not be sent.' : undefined,
      });
    }

    let session;
    let transaction;
    try {
      session = await mongoose.startSession();
      await session.withTransaction(async () => {
        transaction = await MarketplaceTransaction.findOneAndUpdate(
          {
            _id: req.params.transactionId,
            buyer: req.user._id,
            status: 'awaiting_buyer_confirmation',
            listingAutoMarkedSold: { $exists: false },
          },
          {
            $set: { status: 'completed', buyerConfirmedAt: new Date() },
          },
          { new: true, session }
        );
        if (!transaction) {
          const error = new Error('This transaction is not waiting for your confirmation.');
          error.code = 'TRANSACTION_NOT_PENDING';
          throw error;
        }

        const listing = await MarketplaceListing.findOneAndUpdate(
          {
            _id: transaction.listing,
            seller: transaction.seller,
            status: 'available',
            quantity: { $gte: transaction.quantity },
          },
          { $inc: { quantity: -transaction.quantity } },
          { new: true, session }
        );
        if (!listing) {
          const error = new Error('There is not enough stock remaining to complete this transaction.');
          error.code = 'INSUFFICIENT_STOCK';
          throw error;
        }
        if (listing.quantity <= 0) {
          await MarketplaceListing.updateOne(
            {
              _id: listing._id,
              seller: transaction.seller,
              status: 'available',
              quantity: { $lte: 0 },
            },
            { $set: { status: 'sold' } },
            { session }
          );
        }
      });
    } finally {
      if (session) await session.endSession();
    }

    const notificationWarning = await createTransactionChatMessage(
      transaction,
      req.user._id,
      `Buyer confirmed the transaction for ${transaction.quantity} ${transaction.priceUnit}. Stock was deducted.`
    );
    return res.status(200).json({
      success: true,
      transaction,
      notificationWarning,
      message: notificationWarning ? 'Transaction completed, but the chat notification could not be sent.' : undefined,
    });
  } catch (error) {
    if (error.code === 'INSUFFICIENT_STOCK') {
      return res.status(409).json({ success: false, message: error.message });
    }
    if (error.code === 'TRANSACTION_NOT_PENDING') {
      return res.status(409).json({ success: false, message: error.message });
    }
    console.error('Could not confirm marketplace transaction:', error);
    return res.status(500).json({ success: false, message: error.message || 'Could not confirm the transaction.' });
  }
};

exports.cancelMarketplaceTransaction = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.transactionId)) {
    return res.status(400).json({ success: false, message: 'Invalid transaction.' });
  }
  try {
    const transaction = await MarketplaceTransaction.findOneAndUpdate(
      {
        _id: req.params.transactionId,
        seller: req.user._id,
        status: 'awaiting_buyer_confirmation',
        listingAutoMarkedSold: { $exists: false },
      },
      { $set: { status: 'cancelled', cancelledAt: new Date() } },
      { new: true }
    );
    if (!transaction) {
      return res.status(409).json({ success: false, message: 'This transaction can no longer be cancelled.' });
    }
    const notificationWarning = await createTransactionChatMessage(
      transaction,
      req.user._id,
      'Farmer cancelled the transaction. Stock was not changed.'
    );
    return res.status(200).json({
      success: true,
      transaction,
      notificationWarning,
      message: notificationWarning ? 'Transaction updated, but the chat notification could not be sent.' : undefined,
    });
  } catch (error) {
    console.error('Could not cancel marketplace transaction:', error);
    return res.status(500).json({ success: false, message: error.message || 'Could not cancel the transaction.' });
  }
};

exports.getMarketplaceListings = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const query = { status: 'available' };
    if (req.query.category === 'peppercorn') {
      query.category = { $in: ['peppercorn', 'seedlings'] };
    } else if (listingCategories.includes(req.query.category)) {
      query.category = req.query.category;
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = req.query.search.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } }
      ];
    }

    const [listings, total] = await Promise.all([
      MarketplaceListing.find(query)
        .populate('seller', 'name avatar')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MarketplaceListing.countDocuments(query)
    ]);

    return res.status(200).json({
      success: true,
      listings,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error('Could not fetch marketplace listings:', error);
    return res.status(500).json({ success: false, message: 'Could not load marketplace listings.' });
  }
};

exports.getMarketplaceListing = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) {
    return res.status(400).json({ success: false, message: 'Invalid listing ID.' });
  }
  try {
    const listing = await MarketplaceListing.findOne({
      _id: req.params.listingId,
      status: 'available'
    }).populate('seller', 'name avatar');
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found or unavailable.' });
    }
    return res.status(200).json({ success: true, listing });
  } catch (error) {
    console.error('Could not fetch marketplace listing details:', error);
    return res.status(500).json({ success: false, message: 'Could not load listing details.' });
  }
};

exports.contactSeller = async (req, res) => {
  if (req.user?.role !== 'buyer') {
    return res.status(403).json({ success: false, message: 'Only buyer accounts can contact marketplace sellers.' });
  }
  if (!mongoose.isValidObjectId(req.params.listingId)) {
    return res.status(400).json({ success: false, message: 'Invalid listing ID.' });
  }

  try {
    const listing = await MarketplaceListing.findOne({
      _id: req.params.listingId,
      status: 'available'
    }).populate('seller', 'name avatar role isActive');
    if (
      !listing ||
      !listing.seller ||
      listing.seller.isActive === false ||
      !['farmer', 'user', 'admin'].includes(listing.seller.role)
    ) {
      return res.status(404).json({ success: false, message: 'Listing or seller is unavailable.' });
    }

    const buyerId = req.user._id;
    const sellerId = listing.seller._id;
    if (buyerId.toString() === sellerId.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot contact yourself about your listing.' });
    }

    const conversationFilter = { buyer: buyerId, seller: sellerId };
    let conversation;
    try {
      conversation = await MarketplaceConversation.findOneAndUpdate(
        conversationFilter,
        { $set: { listing: listing._id } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      conversation = await MarketplaceConversation.findOneAndUpdate(
        conversationFilter,
        { $set: { listing: listing._id } },
        { new: true }
      );
    }
    if (!conversation) {
      throw new Error('Could not create or retrieve the marketplace conversation.');
    }

    const chatId = [buyerId.toString(), sellerId.toString()].sort().join('-');
    const lastMessage = await Message.findOne({ chatId }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: {
        _id: chatId,
        participants: [
          { _id: buyerId, name: req.user.name, avatar: req.user.avatar },
          { _id: sellerId, name: listing.seller.name, avatar: listing.seller.avatar }
        ],
        lastMessage: lastMessage?.content || null,
        lastMessageBy: lastMessage?.sender || null,
        lastMessageTime: lastMessage?.createdAt || new Date(),
        marketplaceContact: true
      }
    });
  } catch (error) {
    console.error('Could not start marketplace seller conversation:', error);
    return res.status(500).json({ success: false, message: 'Could not open a conversation with this seller.' });
  }
};

exports.getMyListings = async (req, res) => {
  try {
    const listings = await MarketplaceListing.find({ seller: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, listings });
  } catch (error) {
    console.error('Could not fetch farmer marketplace listings:', error);
    return res.status(500).json({ success: false, message: 'Could not load your listings.' });
  }
};

exports.createListing = async (req, res) => {
  const uploadedImages = [];
  const files = req.files || [];
  try {
    const validation = validateListingInput(req.body);
    if (validation.error) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    for (const file of files) {
      uploadedImages.push(await uploadToCloudinary(file.path, 'pipersmart/marketplace'));
    }

    const listing = await MarketplaceListing.create({
      seller: req.user._id,
      ...validation.value,
      image: uploadedImages[0] || undefined,
      images: uploadedImages
    });

    return res.status(201).json({
      success: true,
      message: 'Listing created.',
      listing
    });
  } catch (error) {
    const cleanupErrors = await removeCloudinaryImages(uploadedImages);
    cleanupErrors.forEach((cleanupError) => {
      console.error('Could not clean up marketplace images after failed listing creation:', cleanupError);
    });
    console.error('Could not create farmer marketplace listing:', error);
    return res.status(500).json({ success: false, message: 'Could not create the listing.' });
  } finally {
    await removeTempFiles(files);
  }
};

exports.updateListing = async (req, res) => {
  const uploadedImages = [];
  const files = req.files || [];
  try {
    const validation = validateListingInput(req.body);
    if (validation.error) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const listing = await MarketplaceListing.findOne({
      _id: req.params.listingId,
      seller: req.user._id
    });
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    const currentImages = getListingImages(listing);
    let retainedImages = currentImages;
    if (req.body.keepImageIds !== undefined) {
      let keepImageIds;
      try {
        keepImageIds = JSON.parse(req.body.keepImageIds);
      } catch (error) {
        return res.status(400).json({ success: false, message: 'Invalid retained image list.' });
      }
      if (!Array.isArray(keepImageIds) || keepImageIds.some((id) => typeof id !== 'string')) {
        return res.status(400).json({ success: false, message: 'Invalid retained image list.' });
      }
      retainedImages = currentImages.filter((image) => keepImageIds.includes(image.public_id));
    }
    if (retainedImages.length + files.length > 5) {
      return res.status(400).json({ success: false, message: 'A listing can have no more than 5 photos.' });
    }

    for (const file of files) {
      uploadedImages.push(await uploadToCloudinary(file.path, 'pipersmart/marketplace'));
    }

    const removedImages = currentImages.filter(
      (image) => !retainedImages.some((retained) => retained.public_id === image.public_id)
    );
    const nextImages = [...retainedImages, ...uploadedImages];
    Object.assign(listing, validation.value);
    listing.images = nextImages;
    listing.image = nextImages[0] || { public_id: '', url: '' };
    await listing.save();

    const cleanupErrors = await removeCloudinaryImages(removedImages);

    return res.status(200).json({
      success: true,
      message: cleanupErrors.length
        ? 'Listing updated, but one or more removed photos could not be cleaned up.'
        : 'Listing updated.',
      cleanupWarning: cleanupErrors.length > 0,
      listing
    });
  } catch (error) {
    const cleanupErrors = await removeCloudinaryImages(uploadedImages);
    cleanupErrors.forEach((cleanupError) => {
      console.error('Could not clean up marketplace images after failed update:', cleanupError);
    });
    console.error('Could not update farmer marketplace listing:', error);
    return res.status(500).json({ success: false, message: 'Could not update the listing.' });
  } finally {
    await removeTempFiles(files);
  }
};

exports.updateListingStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!listingStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Choose a valid listing status.' });
    }

    const listing = await MarketplaceListing.findOneAndUpdate(
      { _id: req.params.listingId, seller: req.user._id },
      { status },
      { new: true, runValidators: true }
    );
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    return res.status(200).json({ success: true, listing });
  } catch (error) {
    console.error('Could not update marketplace listing status:', error);
    return res.status(500).json({ success: false, message: 'Could not update listing status.' });
  }
};

exports.deleteListing = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) {
    return res.status(400).json({ success: false, message: 'Invalid listing ID.' });
  }
  try {
    const pendingTransactions = await MarketplaceTransaction.exists({
      listing: req.params.listingId,
      seller: req.user._id,
      status: 'awaiting_buyer_confirmation',
      listingAutoMarkedSold: { $exists: false },
    });
    if (pendingTransactions) {
      return res.status(409).json({
        success: false,
        message: 'Cancel or complete pending transactions before deleting this listing.',
      });
    }
    const listing = await MarketplaceListing.findOneAndDelete({
      _id: req.params.listingId,
      seller: req.user._id
    });
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    const cleanupErrors = await removeCloudinaryImages(getListingImages(listing));
    const cleanupWarning = cleanupErrors.length > 0;
    cleanupErrors.forEach((error) => {
      console.error('Listing was deleted but a marketplace image could not be removed:', error);
    });

    return res.status(200).json({
      success: true,
      message: cleanupWarning
        ? 'Listing deleted, but its image could not be cleaned up.'
        : 'Listing deleted.',
      cleanupWarning
    });
  } catch (error) {
    console.error('Could not delete farmer marketplace listing:', error);
    return res.status(500).json({ success: false, message: 'Could not delete the listing.' });
  }
};

const express = require('express');
const { isAuthenticatedUser, isFarmerOrAdmin } = require('../middlewares/auth');
const { upload } = require('../utils/Multer');
const {
  getMarketplaceListings,
  getMarketplaceListing,
  contactSeller,
  getMarketplaceTransactions,
  createMarketplaceTransaction,
  confirmMarketplaceTransaction,
  cancelMarketplaceTransaction,
  getMyListings,
  createListing,
  updateListing,
  updateListingStatus,
  deleteListing
} = require('../controllers/marketplaceController');

const router = express.Router();

router.get('/listings', getMarketplaceListings);
router.get('/listings/:listingId', getMarketplaceListing);
router.post('/listings/:listingId/contact', isAuthenticatedUser, contactSeller);
router.get('/conversations/:chatId/transactions', isAuthenticatedUser, getMarketplaceTransactions);
router.post('/conversations/:chatId/transactions', isAuthenticatedUser, createMarketplaceTransaction);
router.patch('/transactions/:transactionId/confirm', isAuthenticatedUser, confirmMarketplaceTransaction);
router.patch('/transactions/:transactionId/cancel', isAuthenticatedUser, cancelMarketplaceTransaction);

router.use(isAuthenticatedUser, isFarmerOrAdmin);

router.get('/my-listings', getMyListings);
router.post('/my-listings', upload.array('images', 5), createListing);
router.put('/my-listings/:listingId', upload.array('images', 5), updateListing);
router.patch('/my-listings/:listingId/status', updateListingStatus);
router.delete('/my-listings/:listingId', deleteListing);

module.exports = router;

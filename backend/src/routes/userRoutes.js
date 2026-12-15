const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/authMiddleware');

// Profile Endpoints
router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, userController.updateProfile);
router.patch('/profile', authenticate, userController.updateProfile);
router.put('/profile/image', authenticate, userController.updateProfileImage);
router.patch('/profile/image', authenticate, userController.updateProfileImage);
router.put('/profile-image', authenticate, userController.updateProfileImage);
router.put('/avatar', authenticate, userController.updateProfileImage);

// Preferences Endpoints
router.get('/travel-settings', authenticate, userController.getTravelSettings);
router.put('/travel-settings', authenticate, userController.updateTravelSettings);
router.post('/driver-documents', authenticate, userController.uploadDriverDocument);
router.put('/preferences', authenticate, userController.updatePreferences);

// Emergency Contacts Endpoints
router.get('/emergency-contacts', authenticate, userController.getEmergencyContacts);
router.post('/emergency-contacts', authenticate, userController.addEmergencyContact);
router.put('/emergency-contacts/:id', authenticate, userController.updateEmergencyContact);
router.delete('/emergency-contacts/:id', authenticate, userController.deleteEmergencyContact);

// Real-Time Emergency SOS Endpoint
router.post('/safety/sos', authenticate, userController.triggerEmergencySos);

// GDPR / DPDP Privacy & Data Transparency Endpoints
router.get('/export-data', authenticate, userController.exportUserData);
router.post('/anonymize-data', authenticate, userController.anonymizeUserData);

// Driver Application & Verification Status Endpoints
router.post('/driver-application', authenticate, userController.submitDriverApplication);
router.get('/driver-status', authenticate, userController.getDriverStatus);

module.exports = router;


import express from 'express';
import {
  login,
  register,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  getPublicRegistrationConfig,
  getPublicHomeData,
  submitPublicContact,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/login', login);
router.post('/register', register);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/config', getPublicRegistrationConfig);
router.get('/public-data', getPublicHomeData);
router.post('/contact', submitPublicContact);
router.get('/me', protect, getMe);

export default router;

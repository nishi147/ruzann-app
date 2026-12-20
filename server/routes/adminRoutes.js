import express from 'express';
import {
  getAdminOverview,
  getPayments,
  createPayment,
  updatePayment,
  getCertificates,
  issueCertificate,
  getSupportTickets,
  createSupportTicket,
  replySupportTicket,
  getSettings,
  updateSettings,
  getReports,
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/overview', authorize('admin'), getAdminOverview);
router.get('/reports', authorize('admin'), getReports);

// Payments
router.get('/payments', authorize('admin', 'student'), getPayments);
router.post('/payments', authorize('admin'), createPayment);
router.put('/payments/:id', authorize('admin'), updatePayment);

// Certificates
router.get('/certificates', authorize('admin', 'student'), getCertificates);
router.post('/certificates', authorize('admin'), issueCertificate);

// Support Tickets
router.get('/support', getSupportTickets);
router.post('/support', createSupportTicket);
router.put('/support/:id', replySupportTicket);

// Settings
router.get('/settings', authorize('admin'), getSettings);
router.put('/settings', authorize('admin'), updateSettings);

export default router;

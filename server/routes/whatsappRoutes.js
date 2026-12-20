import express from 'express';
import {
  getWhatsAppOverview,
  sendWhatsApp,
  getTemplates,
  createTemplate,
  deleteTemplate,
  updateWhatsAppPreferences,
  dispatchScheduledReminders,
} from '../controllers/whatsappController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/overview', authorize('admin'), getWhatsAppOverview);
router.post('/send', authorize('admin', 'teacher'), sendWhatsApp);
router.get('/templates', authorize('admin', 'teacher'), getTemplates);
router.post('/templates', authorize('admin'), createTemplate);
router.delete('/templates/:id', authorize('admin'), deleteTemplate);
router.put('/preferences', updateWhatsAppPreferences);
router.post('/reminders/dispatch', authorize('admin'), dispatchScheduledReminders);

export default router;

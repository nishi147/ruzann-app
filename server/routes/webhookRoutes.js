import express from 'express';
import {
  handleLiveKitWebhook,
  verifyZomoWebhook,
  handleZomoWebhook,
} from '../controllers/webhookController.js';

const router = express.Router();

router.post('/livekit', handleLiveKitWebhook);
router.get('/zomo', verifyZomoWebhook);
router.post('/zomo', handleZomoWebhook);

export default router;

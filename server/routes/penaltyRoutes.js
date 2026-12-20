import express from 'express';
import {
  getPenalties,
  createPenalty,
  updatePenalty,
  reversePenalty,
} from '../controllers/penaltyController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

// Students explicitly blocked; teachers can view own penalties only
router.get('/', authorize('admin', 'teacher'), getPenalties);
router.post('/', authorize('admin'), createPenalty);
router.put('/:id', authorize('admin'), updatePenalty);
router.post('/:id/reverse', authorize('admin'), reversePenalty);

export default router;

import express from 'express';
import { getBatches, createBatch, updateBatch, deleteBatch } from '../controllers/batchController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getBatches);
router.post('/', authorize('admin'), createBatch);
router.put('/:id', authorize('admin'), updateBatch);
router.delete('/:id', authorize('admin'), deleteBatch);

export default router;

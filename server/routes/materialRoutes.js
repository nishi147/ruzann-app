import express from 'express';
import {
  getStudyMaterials,
  createStudyMaterial,
  updateStudyMaterial,
  reviewStudyMaterial,
  deleteStudyMaterialRecord,
  accessStudyMaterialFile,
} from '../controllers/materialController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadMaterialFile } from '../middleware/upload.js';

const router = express.Router();

router.use(protect);

router.get('/', authorize('admin', 'teacher', 'student'), getStudyMaterials);
router.post('/', authorize('admin', 'teacher'), uploadMaterialFile.single('file'), createStudyMaterial);
router.put('/:id', authorize('admin', 'teacher'), uploadMaterialFile.single('file'), updateStudyMaterial);
router.post('/:id/review', authorize('admin'), reviewStudyMaterial);
router.delete('/:id', authorize('admin', 'teacher'), deleteStudyMaterialRecord);
router.get('/:id/file', authorize('admin', 'teacher', 'student'), accessStudyMaterialFile);

export default router;

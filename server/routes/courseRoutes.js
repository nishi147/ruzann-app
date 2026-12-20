import express from 'express';
import {
  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  uploadStudyMaterial,
  deleteStudyMaterial,
} from '../controllers/courseController.js';
import { protect, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

router.use(protect);

// Programs
router.get('/programs', getPrograms);
router.post('/programs', authorize('admin'), createProgram);
router.put('/programs/:id', authorize('admin'), updateProgram);
router.delete('/programs/:id', authorize('admin'), deleteProgram);

// Courses
router.get('/', getCourses);
router.get('/:id', getCourseById);
router.post('/', authorize('admin'), upload.single('thumbnail'), createCourse);
router.put('/:id', authorize('admin', 'teacher'), upload.single('thumbnail'), updateCourse);
router.delete('/:id', authorize('admin'), deleteCourse);

// Study Materials
router.post('/:id/materials', authorize('admin', 'teacher'), upload.single('file'), uploadStudyMaterial);
router.delete('/:id/materials/:materialId', authorize('admin', 'teacher'), deleteStudyMaterial);

export default router;

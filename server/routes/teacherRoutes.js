import express from 'express';
import {
  getTeachers,
  getTeacherById,
  createTeacher,
  updateTeacher,
  getMyTeacherDashboard,
  getMyBatches,
  getTeacherStudentPerformance,
} from '../controllers/teacherController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/me/dashboard', authorize('teacher'), getMyTeacherDashboard);
router.get('/me/batches', authorize('teacher'), getMyBatches);
router.get('/me/performance', authorize('teacher'), getTeacherStudentPerformance);

router.get('/', authorize('admin'), getTeachers);
router.get('/:id', authorize('admin'), getTeacherById);
router.post('/', authorize('admin'), createTeacher);
router.put('/:id', authorize('admin'), updateTeacher);

export default router;

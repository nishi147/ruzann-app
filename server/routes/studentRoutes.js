import express from 'express';
import {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getMyStudentDashboard,
  updateMyStudentProfile,
  getMyCourses,
  toggleLessonCompletion,
} from '../controllers/studentController.js';
import { protect, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

router.use(protect);

// Student self routes
router.get('/me/dashboard', authorize('student'), getMyStudentDashboard);
router.put('/me/profile', authorize('student'), upload.single('avatar'), updateMyStudentProfile);
router.get('/me/courses', authorize('student'), getMyCourses);
router.post('/me/courses/:courseId/lessons/:lessonId/toggle', authorize('student'), toggleLessonCompletion);

// Admin & Teacher read routes
router.get('/', authorize('admin', 'teacher'), getStudents);
router.get('/:id', authorize('admin', 'teacher'), getStudentById);

// Admin write routes
router.post('/', authorize('admin'), createStudent);
router.put('/:id', authorize('admin'), updateStudent);
router.delete('/:id', authorize('admin'), deleteStudent);

export default router;

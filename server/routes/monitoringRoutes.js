import express from 'express';
import {
  getTeacherMonitoring,
  getAdminMonitoring,
  getClassMonitoringDetail,
  getClassMonitoringEvents,
  submitTeacherExplanation,
  submitAdminReview,
} from '../controllers/monitoringController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

// Students are explicitly forbidden from teacher performance & monitoring endpoints
router.get('/teacher', authorize('teacher'), getTeacherMonitoring);
router.get('/admin', authorize('admin'), getAdminMonitoring);
router.get('/:classId', authorize('admin', 'teacher'), getClassMonitoringDetail);
router.get('/:classId/events', authorize('admin', 'teacher'), getClassMonitoringEvents);
router.post('/:classId/explanation', authorize('teacher'), submitTeacherExplanation);
router.post('/:classId/review', authorize('admin'), submitAdminReview);

export default router;

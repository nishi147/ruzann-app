import express from 'express';
import {
  getClasses,
  getCalendarData,
  createClass,
  updateClass,
  deleteClass,
  startClassRoom,
  endClassRoom,
  cancelClassSession,
  requestClassReschedule,
  getClassRoomToken,
} from '../controllers/classController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getClasses);
router.get('/calendar', getCalendarData);
router.post('/', authorize('admin', 'teacher'), createClass);
router.put('/:id', authorize('admin', 'teacher'), updateClass);
router.delete('/:id', authorize('admin'), deleteClass);

// LiveKit Classroom Lifecycle & Token
router.post('/:id/start', authorize('admin', 'teacher'), startClassRoom);
router.post('/:id/end', authorize('admin', 'teacher'), endClassRoom);
router.post('/:id/cancel', authorize('admin', 'teacher'), cancelClassSession);
router.post('/:id/reschedule-request', authorize('admin', 'teacher'), requestClassReschedule);
router.get('/:id/room-token', authorize('admin', 'teacher', 'student'), getClassRoomToken);

export default router;

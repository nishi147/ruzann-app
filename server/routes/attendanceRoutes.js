import express from 'express';
import { getAttendance, markAttendance, updateAttendance } from '../controllers/attendanceController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getAttendance);
router.post('/', authorize('admin', 'teacher'), markAttendance);
router.put('/:id', authorize('admin', 'teacher'), updateAttendance);

export default router;

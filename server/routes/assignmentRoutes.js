import express from 'express';
import {
  getAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  submitAssignment,
  getSubmissions,
  evaluateSubmission,
} from '../controllers/assignmentController.js';
import { protect, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

router.use(protect);

router.get('/', getAssignments);
router.post('/', authorize('admin', 'teacher'), upload.array('attachments', 5), createAssignment);
router.put('/:id', authorize('admin', 'teacher'), upload.array('attachments', 5), updateAssignment);
router.delete('/:id', authorize('admin', 'teacher'), deleteAssignment);

// Submissions
router.get('/submissions/list', getSubmissions);
router.post('/submissions', authorize('student'), upload.array('files', 5), submitAssignment);
router.put('/submissions/:id/evaluate', authorize('admin', 'teacher'), evaluateSubmission);

export default router;

import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Batch from '../models/Batch.js';
import Notification from '../models/Notification.js';
import { persistUploadedFile } from '../middleware/upload.js';
import { emitNotification } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

export const getAssignments = async (req, res) => {
  try {
    const { batchId, status, search = '' } = req.query;
    const filter = {};
    if (batchId) filter.batch = batchId;
    if (status) filter.status = status;
    if (search) {
      filter.title = { $regex: search, $options: 'i' };
    }

    if (req.user.role === 'teacher') {
      filter.teacher = req.user._id;
    } else if (req.user.role === 'student') {
      const batches = await Batch.find({ students: req.user._id }).select('_id');
      filter.batch = { $in: batches.map((b) => b._id) };
      filter.status = 'active';
    }

    const assignments = await Assignment.find(filter)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('teacher', 'name email avatar')
      .sort({ deadline: 1 });

    if (req.user.role === 'student') {
      const subs = await Submission.find({
        student: req.user._id,
        assignment: { $in: assignments.map((a) => a._id) },
      });
      const subMap = new Map(subs.map((s) => [String(s.assignment), s]));
      const now = new Date();

      const enriched = assignments.map((a) => {
        const sub = subMap.get(String(a._id));
        let computedStatus = sub?.status || 'Pending';
        if (!sub && new Date(a.deadline) < now) {
          computedStatus = 'Overdue';
        }
        return {
          ...a.toObject(),
          submission: sub || null,
          computedStatus,
        };
      });
      return res.json({ assignments: enriched });
    }

    res.json({ assignments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createAssignment = async (req, res) => {
  try {
    const { title, description, instructions, course, batch, deadline, allowLateSubmission, maxMarks } = req.body;
    if (!title || !description || !course || !batch || !deadline) {
      return res.status(400).json({ message: 'Title, description, course, batch, and deadline are required.' });
    }

    const attachments = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        attachments.push(await persistUploadedFile(file, 'ruzann/assignments'));
      }
    }

    const assignment = await Assignment.create({
      title,
      description,
      instructions: instructions || '',
      course,
      batch,
      teacher: req.user._id,
      deadline,
      allowLateSubmission: allowLateSubmission === 'true' || allowLateSubmission === true,
      maxMarks: Number(maxMarks) || 100,
      attachments,
    });

    const notif = await Notification.create({
      title: `New Assignment: ${title}`,
      message: `Due on ${new Date(deadline).toLocaleDateString()}`,
      type: 'assignment',
      targetType: 'batch',
      targetBatch: batch,
      link: '/student/assignments',
      createdBy: req.user._id,
    });
    emitNotification(req.app.get('io'), notif);

    await dispatchAutomatedWhatsApp({
      batchId: batch,
      role: 'student',
      category: 'assignment_created',
      preferenceKey: 'assignments',
      text: `New Assignment: "${title}". Deadline: ${new Date(deadline).toLocaleDateString()}. Submit on the RUZANN portal.`,
      batch,
      course,
      idempotencyPrefix: `asgn-create-${assignment._id}`,
      sentBy: req.user._id,
      io: req.app.get('io'),
    });

    res.status(201).json({ assignment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });

    if (req.user.role === 'teacher' && String(assignment.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only edit your own assignments.' });
    }

    const prevDeadline = assignment.deadline ? new Date(assignment.deadline).getTime() : null;
    const fields = ['title', 'description', 'instructions', 'course', 'batch', 'deadline', 'maxMarks', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) assignment[f] = req.body[f];
    });
    if (req.body.allowLateSubmission !== undefined) {
      assignment.allowLateSubmission = req.body.allowLateSubmission === 'true' || req.body.allowLateSubmission === true;
    }

    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        assignment.attachments.push(await persistUploadedFile(file, 'ruzann/assignments'));
      }
    }

    await assignment.save();

    const nextDeadline = assignment.deadline ? new Date(assignment.deadline).getTime() : null;
    if (req.body.deadline !== undefined && prevDeadline !== nextDeadline) {
      const notif = await Notification.create({
        title: `Deadline Updated: ${assignment.title}`,
        message: `New due date: ${new Date(assignment.deadline).toLocaleDateString()}.`,
        type: 'assignment',
        targetType: 'batch',
        targetBatch: assignment.batch,
        link: '/student/assignments',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), notif);

      await dispatchAutomatedWhatsApp({
        batchId: assignment.batch,
        role: 'student',
        category: 'assignment_deadline_changed',
        preferenceKey: 'assignments',
        text: `Assignment Deadline Updated: "${assignment.title}" is now due on ${new Date(assignment.deadline).toLocaleDateString()}.`,
        batch: assignment.batch,
        course: assignment.course,
        idempotencyPrefix: `asgn-dl-${assignment._id}-${nextDeadline}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    res.json({ assignment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });
    if (req.user.role === 'teacher' && String(assignment.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized.' });
    }
    await assignment.deleteOne();
    res.json({ message: 'Assignment deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const submitAssignment = async (req, res) => {
  try {
    const { assignmentId, notes } = req.body;
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });

    const now = new Date();
    if (now > new Date(assignment.deadline) && !assignment.allowLateSubmission) {
      return res.status(400).json({ message: 'Deadline has passed and late submissions are disabled.' });
    }

    const files = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        files.push(await persistUploadedFile(file, 'ruzann/submissions'));
      }
    }

    if (files.length === 0 && !notes) {
      return res.status(400).json({ message: 'Please upload at least one file or provide submission notes.' });
    }

    const submission = await Submission.findOneAndUpdate(
      { assignment: assignmentId, student: req.user._id },
      {
        assignment: assignmentId,
        student: req.user._id,
        batch: assignment.batch,
        files,
        notes: notes || '',
        submittedAt: now,
        status: 'Submitted',
        resubmissionRequested: false,
      },
      { new: true, upsert: true }
    );

    if (assignment.teacher) {
      const tNotif = await Notification.create({
        title: `New Submission: ${assignment.title}`,
        message: `${req.user.name} submitted "${assignment.title}".`,
        type: 'assignment',
        targetType: 'user',
        targetUsers: [assignment.teacher],
        link: '/teacher/assignments',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), tNotif);

      await dispatchAutomatedWhatsApp({
        userIds: [assignment.teacher],
        role: 'teacher',
        category: 'assignment_submitted',
        preferenceKey: 'assignments',
        text: `Assignment Submitted: ${req.user.name} submitted "${assignment.title}". Open RUZANN Teacher Panel to review.`,
        batch: assignment.batch,
        course: assignment.course,
        idempotencyPrefix: `asgn-sub-${submission._id}-${now.getTime()}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    res.status(201).json({ submission });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSubmissions = async (req, res) => {
  try {
    const { assignmentId, status } = req.query;
    const filter = {};
    if (assignmentId) filter.assignment = assignmentId;
    if (status) filter.status = status;

    if (req.user.role === 'student') {
      filter.student = req.user._id;
    } else if (req.user.role === 'teacher') {
      const myAssignments = await Assignment.find({ teacher: req.user._id }).select('_id');
      if (!assignmentId) {
        filter.assignment = { $in: myAssignments.map((a) => a._id) };
      }
    }

    const submissions = await Submission.find(filter)
      .populate('student', 'name email avatar')
      .populate('assignment', 'title maxMarks deadline course batch')
      .populate('evaluatedBy', 'name')
      .sort({ submittedAt: -1 });

    res.json({ submissions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const evaluateSubmission = async (req, res) => {
  try {
    const { marks, feedback, status, resubmissionRequested } = req.body;
    const submission = await Submission.findById(req.params.id).populate('assignment', 'title teacher maxMarks');
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });

    if (req.user.role === 'teacher' && String(submission.assignment.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to evaluate this submission.' });
    }

    if (marks !== undefined) submission.marks = Number(marks);
    if (feedback !== undefined) submission.feedback = feedback;
    submission.resubmissionRequested = Boolean(resubmissionRequested);
    submission.status = resubmissionRequested ? 'Pending' : status || 'Evaluated';
    submission.evaluatedBy = req.user._id;
    submission.evaluatedAt = new Date();
    await submission.save();

    const notif = await Notification.create({
      title: `Assignment Evaluated: ${submission.assignment.title}`,
      message: resubmissionRequested
        ? 'Your teacher requested a resubmission.'
        : `You scored ${submission.marks}/${submission.assignment.maxMarks}.`,
      type: 'feedback',
      targetType: 'user',
      targetUsers: [submission.student],
      link: '/student/assignments',
      createdBy: req.user._id,
    });
    emitNotification(req.app.get('io'), notif);

    await dispatchAutomatedWhatsApp({
      userIds: [submission.student],
      role: 'student',
      category: 'assignment_evaluated',
      preferenceKey: 'assignments',
      text: resubmissionRequested
        ? `Resubmission Requested for "${submission.assignment.title}". Check teacher remarks on RUZANN.`
        : `Assignment Evaluated: "${submission.assignment.title}" — Score: ${submission.marks}/${submission.assignment.maxMarks}.`,
      batch: submission.batch,
      idempotencyPrefix: `asgn-eval-${submission._id}-${submission.evaluatedAt.getTime()}`,
      sentBy: req.user._id,
      io: req.app.get('io'),
    });

    res.json({ submission });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

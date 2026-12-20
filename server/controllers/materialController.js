import fs from 'fs';
import path from 'path';
import StudyMaterial from '../models/StudyMaterial.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { persistStudyMaterialFile } from '../middleware/upload.js';
import { emitNotification, logActivity } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

const teacherHasCourseAccess = async (teacherId, courseId) => {
  const course = await Course.findById(courseId).select('assignedTeachers');
  if (!course) return { exists: false, allowed: false };
  if (course.assignedTeachers.some((t) => String(t) === String(teacherId))) {
    return { exists: true, allowed: true, course };
  }
  const batchMatch = await Batch.findOne({ teachers: teacherId, courses: courseId }).select('_id');
  return { exists: true, allowed: Boolean(batchMatch), course };
};

const studentHasMaterialAccess = async (studentId, material) => {
  if (material.status !== 'published') return false;
  const courseId = material.course?._id || material.course;
  const [enrollment, studentBatches] = await Promise.all([
    Enrollment.findOne({ student: studentId, course: courseId, status: { $ne: 'dropped' } }).select('batch'),
    Batch.find({ students: studentId }).select('_id'),
  ]);

  const myBatchIds = new Set(studentBatches.map((b) => String(b._id)));
  if (enrollment?.batch) myBatchIds.add(String(enrollment.batch));

  // Student must be enrolled in the course directly or via an active batch containing the course
  let isEnrolledInCourse = Boolean(enrollment);
  if (!isEnrolledInCourse && studentBatches.length > 0) {
    const batchCourseCount = await Batch.countDocuments({ _id: { $in: Array.from(myBatchIds) }, courses: courseId });
    isEnrolledInCourse = batchCourseCount > 0;
  }
  if (!isEnrolledInCourse) return false;

  const targetBatches = (material.publishedBatches || []).map((b) => String(b._id || b));
  if (targetBatches.length > 0) {
    return targetBatches.some((bId) => myBatchIds.has(bId));
  }
  if (material.batch) {
    return myBatchIds.has(String(material.batch?._id || material.batch));
  }
  return true;
};

const sanitizeForResponse = (matDoc) => {
  const obj = matDoc.toObject ? matDoc.toObject() : { ...matDoc };
  delete obj.localFilePath;
  return obj;
};

/**
 * GET /api/materials
 * Role-scoped study materials listing with approval counts & metadata.
 */
export const getStudyMaterials = async (req, res) => {
  try {
    const { status, courseId, batchId, teacherId, subject, topic, search = '' } = req.query;
    const filter = {};

    if (courseId) filter.course = courseId;
    if (batchId) {
      filter.$or = [{ batch: batchId }, { publishedBatches: batchId }];
    }
    if (subject) filter.subject = { $regex: subject, $options: 'i' };
    if (topic) filter.topic = { $regex: topic, $options: 'i' };
    if (search) {
      const searchCond = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
        { topic: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    if (req.user.role === 'admin') {
      if (status && status !== 'all') filter.status = status;
      if (teacherId) filter.uploadedBy = teacherId;
    } else if (req.user.role === 'teacher') {
      filter.uploadedBy = req.user._id;
      if (status && status !== 'all') filter.status = status;
    } else if (req.user.role === 'student') {
      // Strictly ONLY published materials belonging to student's enrolled courses & batches
      filter.status = 'published';
      const [enrollments, studentBatches] = await Promise.all([
        Enrollment.find({ student: req.user._id, status: { $ne: 'dropped' } }).select('course batch'),
        Batch.find({ students: req.user._id }).select('_id courses'),
      ]);
      const enrolledCourseIds = new Set(enrollments.map((e) => String(e.course)));
      const myBatchIds = new Set(studentBatches.map((b) => String(b._id)));
      enrollments.forEach((e) => {
        if (e.batch) myBatchIds.add(String(e.batch));
      });
      studentBatches.forEach((b) => (b.courses || []).forEach((c) => enrolledCourseIds.add(String(c))));

      filter.course = courseId
        ? enrolledCourseIds.has(String(courseId))
          ? courseId
          : null
        : { $in: Array.from(enrolledCourseIds) };

      const batchAccessOr = [
        {
          $and: [
            { $or: [{ batch: { $exists: false } }, { batch: null }] },
            { $or: [{ publishedBatches: { $exists: false } }, { publishedBatches: { $size: 0 } }] },
          ],
        },
      ];
      if (myBatchIds.size > 0) {
        const arr = Array.from(myBatchIds);
        batchAccessOr.push({ batch: { $in: arr } });
        batchAccessOr.push({ publishedBatches: { $in: arr } });
      }
      if (filter.$and) {
        filter.$and.push({ $or: batchAccessOr });
      } else {
        filter.$and = [{ $or: batchAccessOr }];
      }
    }

    const materials = await StudyMaterial.find(filter)
      .populate('course', 'title code classType')
      .populate('batch', 'name code')
      .populate('publishedBatches', 'name code')
      .populate('uploadedBy', 'name email role')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });

    // Summary counts for admin/teacher tabs
    let counts = {};
    if (req.user.role === 'admin' || req.user.role === 'teacher') {
      const baseMatch = req.user.role === 'teacher' ? { uploadedBy: req.user._id } : {};
      const agg = await StudyMaterial.aggregate([
        { $match: baseMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]);
      counts = agg.reduce((acc, row) => ({ ...acc, [row._id]: row.count }), {});
    }

    res.json({
      materials: materials.map(sanitizeForResponse),
      counts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/materials
 * Teachers & Super Admin upload study material.
 * Teachers are strictly forced into 'draft' or 'pending_approval' (cannot publish directly).
 */
export const createStudyMaterial = async (req, res) => {
  try {
    const {
      title,
      description = '',
      course,
      batch,
      subject = 'General',
      topic = '',
      tags = '',
      saveAsDraft,
      publishImmediately,
      externalUrl,
    } = req.body;

    if (!title || !course) {
      return res.status(400).json({ message: 'Material title and course are required.' });
    }

    if (req.user.role === 'teacher') {
      const access = await teacherHasCourseAccess(req.user._id, course);
      if (!access.exists) return res.status(404).json({ message: 'Course not found.' });
      if (!access.allowed) {
        return res.status(403).json({ message: 'You are not assigned to this course.' });
      }
    } else {
      const courseExists = await Course.exists({ _id: course });
      if (!courseExists) return res.status(404).json({ message: 'Course not found.' });
    }

    if (!req.file && !externalUrl) {
      return res.status(400).json({ message: 'Please attach a document/image file or provide a valid URL.' });
    }

    let fileData = {
      fileName: title.trim(),
      fileUrl: externalUrl || '',
      localFilePath: '',
      fileType: 'link',
      mimeType: '',
      fileSize: 0,
    };

    if (req.file) {
      fileData = await persistStudyMaterialFile(req.file);
    }

    const parsedTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags)
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    // Strictly enforce approval gate: Teachers CANNOT publish directly or auto-approve
    let status = 'pending_approval';
    let reviewedBy;
    let reviewedAt;
    let publishedBy;
    let publishedAt;

    if (saveAsDraft === true || saveAsDraft === 'true') {
      status = 'draft';
    } else if (req.user.role === 'admin' && (publishImmediately === true || publishImmediately === 'true')) {
      status = 'published';
      reviewedBy = req.user._id;
      reviewedAt = new Date();
      publishedBy = req.user._id;
      publishedAt = new Date();
    }

    const material = new StudyMaterial({
      title: title.trim(),
      description: description.trim(),
      fileUrl: fileData.fileUrl || 'pending-id',
      localFilePath: fileData.localFilePath,
      fileName: fileData.fileName,
      fileType: fileData.fileType,
      mimeType: fileData.mimeType,
      fileSize: fileData.fileSize,
      uploadedBy: req.user._id,
      course,
      batch: batch || undefined,
      subject: subject.trim() || 'General',
      topic: topic.trim(),
      tags: parsedTags,
      status,
      reviewedBy,
      reviewedAt,
      publishedBy,
      publishedAt,
    });

    if (fileData.localFilePath) {
      material.fileUrl = `/api/materials/${material._id}/file`;
    }
    await material.save();

    // Notifications + WhatsApp
    if (status === 'pending_approval' && req.user.role === 'teacher') {
      const adminNotif = await Notification.create({
        title: `New Study Material Submitted: ${material.title}`,
        message: `${req.user.name} submitted "${material.title}" (${material.subject}) for admin approval.`,
        type: 'announcement',
        targetType: 'role',
        targetRole: 'admin',
        link: '/admin/materials',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), adminNotif);

      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      await dispatchAutomatedWhatsApp({
        userIds: admins.map((a) => a._id),
        role: 'admin',
        category: 'material_submitted',
        preferenceKey: 'announcements',
        text: `Study Material Approval Needed: ${req.user.name} uploaded "${material.title}" (${material.subject}). Review in RUZANN Admin Panel.`,
        batch: material.batch || null,
        course: material.course,
        idempotencyPrefix: `mat-sub-${material._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    } else if (status === 'published') {
      await notifyStudentsOnPublishedMaterial({ material, actorId: req.user._id, io: req.app.get('io') });
    }

    await logActivity({
      user: req.user._id,
      action: 'UPLOAD_STUDY_MATERIAL',
      entityType: 'StudyMaterial',
      entityId: material._id,
      details: `Uploaded study material "${material.title}" (${status})`,
      req,
    });

    const populated = await StudyMaterial.findById(material._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('uploadedBy', 'name email role');

    res.status(201).json({ material: sanitizeForResponse(populated) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const notifyStudentsOnPublishedMaterial = async ({ material, actorId, io }) => {
  try {
    const courseDoc = await Course.findById(material.course).select('title');
    let studentIds = [];
    const targetBatches =
      (material.publishedBatches || []).length > 0
        ? material.publishedBatches
        : material.batch
          ? [material.batch]
          : [];

    if (targetBatches.length > 0) {
      const batches = await Batch.find({ _id: { $in: targetBatches } }).select('students');
      const set = new Set();
      batches.forEach((b) => (b.students || []).forEach((s) => set.add(String(s))));
      studentIds = Array.from(set);
    } else {
      const [enrolls, batches] = await Promise.all([
        Enrollment.find({ course: material.course, status: { $ne: 'dropped' } }).select('student'),
        Batch.find({ courses: material.course }).select('students'),
      ]);
      const set = new Set(enrolls.map((e) => String(e.student)));
      batches.forEach((b) => (b.students || []).forEach((s) => set.add(String(s))));
      studentIds = Array.from(set);
    }

    if (studentIds.length > 0) {
      const notif = await Notification.create({
        title: `New Study Material: ${material.title}`,
        message: `${courseDoc?.title || 'Course'} • ${material.subject}${material.topic ? ` (${material.topic})` : ''} is now available.`,
        type: 'course',
        targetType: 'user',
        targetUsers: studentIds,
        link: '/student/materials',
        createdBy: actorId,
      });
      emitNotification(io, notif);

      await dispatchAutomatedWhatsApp({
        userIds: studentIds,
        role: 'student',
        category: 'material_published',
        preferenceKey: 'classes',
        text: `New Study Material Published: "${material.title}" for ${courseDoc?.title || 'your course'} (${material.subject}). View it inside RUZANN.`,
        batch: material.batch || null,
        course: material.course,
        idempotencyPrefix: `mat-pub-${material._id}`,
        sentBy: actorId,
        io,
      });
    }
  } catch (err) {
    console.warn('Student material publish notification error:', err.message);
  }
};

/**
 * PUT /api/materials/:id
 * Teachers can update & resubmit their own draft/rejected/pending materials (never approve/publish).
 * Admins can edit any material metadata.
 */
export const updateStudyMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ message: 'Study material not found.' });

    if (req.user.role === 'teacher') {
      if (String(material.uploadedBy) !== String(req.user._id)) {
        return res.status(403).json({ message: 'You can only edit materials you uploaded.' });
      }
      if (['approved', 'published', 'archived'].includes(material.status)) {
        return res.status(400).json({ message: 'Approved, published, or archived materials cannot be edited by teacher.' });
      }
    }

    const { title, description, course, batch, subject, topic, tags, submitForApproval } = req.body;
    if (title !== undefined) material.title = String(title).trim();
    if (description !== undefined) material.description = String(description).trim();
    if (course !== undefined) material.course = course;
    if (batch !== undefined) material.batch = batch || undefined;
    if (subject !== undefined) material.subject = String(subject).trim() || 'General';
    if (topic !== undefined) material.topic = String(topic).trim();
    if (tags !== undefined) {
      material.tags = Array.isArray(tags)
        ? tags.map((t) => String(t).trim()).filter(Boolean)
        : String(tags)
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
    }

    if (req.file) {
      if (material.localFilePath && fs.existsSync(material.localFilePath)) {
        fs.unlink(material.localFilePath, () => {});
      }
      const fileData = await persistStudyMaterialFile(req.file);
      material.fileName = fileData.fileName;
      material.fileType = fileData.fileType;
      material.mimeType = fileData.mimeType;
      material.fileSize = fileData.fileSize;
      material.localFilePath = fileData.localFilePath;
      material.fileUrl = fileData.localFilePath ? `/api/materials/${material._id}/file` : fileData.fileUrl;
    }

    if (req.user.role === 'teacher' && (submitForApproval === true || submitForApproval === 'true')) {
      material.status = 'pending_approval';
      material.rejectionReason = '';
      material.correctionNote = '';
    }

    await material.save();

    if (req.user.role === 'teacher' && material.status === 'pending_approval') {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      await dispatchAutomatedWhatsApp({
        userIds: admins.map((a) => a._id),
        role: 'admin',
        category: 'material_submitted',
        preferenceKey: 'announcements',
        text: `Updated Study Material Submitted: ${req.user.name} submitted "${material.title}" for approval.`,
        course: material.course,
        idempotencyPrefix: `mat-resub-${material._id}-${Date.now()}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    const populated = await StudyMaterial.findById(material._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('uploadedBy', 'name email role')
      .populate('reviewedBy', 'name');

    res.json({ material: sanitizeForResponse(populated) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/materials/:id/review
 * Super Admin ONLY: approve, reject (mandatory reason), request_corrections, publish, archive.
 */
export const reviewStudyMaterial = async (req, res) => {
  try {
    const { action, rejectionReason = '', correctionNote = '', publishedBatches } = req.body;
    const material = await StudyMaterial.findById(req.params.id).populate('course', 'title');
    if (!material) return res.status(404).json({ message: 'Study material not found.' });

    const now = new Date();

    if (action === 'approve' || action === 'approve_and_publish') {
      material.status = action === 'approve_and_publish' ? 'published' : 'approved';
      material.reviewedBy = req.user._id;
      material.reviewedAt = now;
      material.rejectionReason = '';
      if (action === 'approve_and_publish') {
        material.publishedBy = req.user._id;
        material.publishedAt = now;
        if (Array.isArray(publishedBatches)) {
          material.publishedBatches = publishedBatches;
        }
      }
      await material.save();

      const tNotif = await Notification.create({
        title: `Study Material Approved: ${material.title}`,
        message:
          action === 'approve_and_publish'
            ? `Your material "${material.title}" was approved and published to students.`
            : `Your material "${material.title}" was approved by Super Admin.`,
        type: 'feedback',
        targetType: 'user',
        targetUsers: [material.uploadedBy],
        link: '/teacher/materials',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), tNotif);

      await dispatchAutomatedWhatsApp({
        userIds: [material.uploadedBy],
        role: 'teacher',
        category: 'material_approved',
        preferenceKey: 'announcements',
        text: `Material Approved: "${material.title}" has been ${action === 'approve_and_publish' ? 'approved and published' : 'approved'} by Super Admin.`,
        course: material.course?._id || material.course,
        idempotencyPrefix: `mat-app-${material._id}-${now.getTime()}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });

      if (action === 'approve_and_publish') {
        await notifyStudentsOnPublishedMaterial({ material, actorId: req.user._id, io: req.app.get('io') });
      }
    } else if (action === 'publish') {
      if (!['approved', 'pending_approval', 'published'].includes(material.status)) {
        return res.status(400).json({ message: 'Only approved materials can be published.' });
      }
      material.status = 'published';
      if (!material.reviewedBy) {
        material.reviewedBy = req.user._id;
        material.reviewedAt = now;
      }
      material.publishedBy = req.user._id;
      material.publishedAt = now;
      if (Array.isArray(publishedBatches)) {
        material.publishedBatches = publishedBatches;
      }
      await material.save();

      await notifyStudentsOnPublishedMaterial({ material, actorId: req.user._id, io: req.app.get('io') });
    } else if (action === 'reject' || action === 'request_corrections') {
      const reasonText = String(rejectionReason || correctionNote || '').trim();
      if (!reasonText) {
        return res.status(400).json({ message: 'A rejection or correction reason is required.' });
      }
      material.status = 'rejected';
      material.reviewedBy = req.user._id;
      material.reviewedAt = now;
      material.rejectionReason = reasonText;
      if (action === 'request_corrections') {
        material.correctionNote = reasonText;
      }
      await material.save();

      const tNotif = await Notification.create({
        title: `Study Material Rejected: ${material.title}`,
        message: `Admin feedback: ${reasonText}`,
        type: 'feedback',
        targetType: 'user',
        targetUsers: [material.uploadedBy],
        link: '/teacher/materials',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), tNotif);

      await dispatchAutomatedWhatsApp({
        userIds: [material.uploadedBy],
        role: 'teacher',
        category: 'material_rejected',
        preferenceKey: 'announcements',
        text: `Study Material Rejected: "${material.title}". Reason: ${reasonText}. Update and resubmit on RUZANN.`,
        course: material.course?._id || material.course,
        idempotencyPrefix: `mat-rej-${material._id}-${now.getTime()}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    } else if (action === 'archive') {
      material.status = 'archived';
      material.archivedBy = req.user._id;
      material.archivedAt = now;
      await material.save();
    } else {
      return res.status(400).json({ message: 'Invalid review action.' });
    }

    await logActivity({
      user: req.user._id,
      action: 'REVIEW_STUDY_MATERIAL',
      entityType: 'StudyMaterial',
      entityId: material._id,
      details: `Material "${material.title}" action=${action}`,
      req,
    });

    const populated = await StudyMaterial.findById(material._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('publishedBatches', 'name code')
      .populate('uploadedBy', 'name email role')
      .populate('reviewedBy', 'name');

    res.json({ material: sanitizeForResponse(populated) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * DELETE /api/materials/:id
 * Admins can delete any material; Teachers can only delete their own draft/rejected materials.
 */
export const deleteStudyMaterialRecord = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ message: 'Study material not found.' });

    if (req.user.role === 'teacher') {
      if (String(material.uploadedBy) !== String(req.user._id)) {
        return res.status(403).json({ message: 'You can only delete your own uploaded materials.' });
      }
      if (['approved', 'published'].includes(material.status)) {
        return res.status(403).json({ message: 'Published or approved materials can only be archived/deleted by Super Admin.' });
      }
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete study materials.' });
    }

    if (material.localFilePath && fs.existsSync(material.localFilePath)) {
      fs.unlink(material.localFilePath, () => {});
    }

    await material.deleteOne();
    await logActivity({
      user: req.user._id,
      action: 'DELETE_STUDY_MATERIAL',
      entityType: 'StudyMaterial',
      entityId: material._id,
      details: `Deleted study material "${material.title}"`,
      req,
    });

    res.json({ message: 'Study material deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /api/materials/:id/file
 * Authenticated & RBAC-enforced file preview/download endpoint.
 * Students cannot access rejected, archived, pending, approved (unpublished), or un-enrolled files.
 */
export const accessStudyMaterialFile = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ message: 'Study material not found.' });

    if (req.user.role === 'student') {
      const allowed = await studentHasMaterialAccess(req.user._id, material);
      if (!allowed) {
        return res.status(403).json({ message: 'You do not have permission to access this study material.' });
      }
    } else if (req.user.role === 'teacher') {
      const isUploader = String(material.uploadedBy) === String(req.user._id);
      if (!isUploader) {
        const access = await teacherHasCourseAccess(req.user._id, material.course);
        if (!access.allowed || material.status === 'archived') {
          return res.status(403).json({ message: 'Access denied to this study material.' });
        }
      }
    }

    const downloadMode = req.query.download === '1' || req.query.download === 'true';

    if (material.localFilePath && fs.existsSync(material.localFilePath)) {
      const safeName = material.fileName || `${material.title}.${material.fileType || 'pdf'}`;
      if (material.mimeType) res.setHeader('Content-Type', material.mimeType);
      res.setHeader(
        'Content-Disposition',
        `${downloadMode ? 'attachment' : 'inline'}; filename="${path.basename(safeName).replace(/"/g, '')}"`
      );
      return fs.createReadStream(material.localFilePath).pipe(res);
    }

    if (material.fileUrl && /^https?:\/\//i.test(material.fileUrl)) {
      return res.json({ externalUrl: material.fileUrl, fileName: material.fileName, fileType: material.fileType });
    }

    return res.status(404).json({ message: 'Material file is unavailable.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

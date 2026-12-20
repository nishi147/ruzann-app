import Course from '../models/Course.js';
import Program from '../models/Program.js';
import Batch from '../models/Batch.js';
import Enrollment from '../models/Enrollment.js';
import Notification from '../models/Notification.js';
import { persistUploadedFile } from '../middleware/upload.js';
import { emitNotification, logActivity } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

export const getPrograms = async (req, res) => {
  try {
    const programs = await Program.find().sort({ order: 1, createdAt: 1 });
    const enriched = await Promise.all(
      programs.map(async (p) => ({
        ...p.toObject(),
        courseCount: await Course.countDocuments({ program: p._id }),
        batchCount: await Batch.countDocuments({ program: p._id }),
      }))
    );
    res.json({ programs: enriched });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createProgram = async (req, res) => {
  try {
    const { name, description, gradeRange, order } = req.body;
    if (!name) return res.status(400).json({ message: 'Program name is required.' });
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const program = await Program.create({ name, slug, description, gradeRange, order: Number(order) || 0 });
    res.status(201).json({ program });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateProgram = async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.name) {
      updates.slug = updates.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    const program = await Program.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!program) return res.status(404).json({ message: 'Program not found.' });
    res.json({ program });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteProgram = async (req, res) => {
  try {
    const program = await Program.findByIdAndDelete(req.params.id);
    if (!program) return res.status(404).json({ message: 'Program not found.' });
    res.json({ message: 'Program deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCourses = async (req, res) => {
  try {
    const { search = '', status, programId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (programId) filter.program = programId;
    if (req.user.role === 'teacher') {
      filter.assignedTeachers = req.user._id;
    }
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
      ];
    }

    const courses = await Course.find(filter)
      .populate('program', 'name gradeRange')
      .populate('assignedTeachers', 'name email avatar')
      .sort({ createdAt: -1 });
    res.json({ courses });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id)
      .populate('program', 'name gradeRange')
      .populate('assignedTeachers', 'name email avatar')
      .populate('materials.uploadedBy', 'name')
      .populate('materials.batch', 'name code');
    if (!course) return res.status(404).json({ message: 'Course not found.' });
    const [enrollments, batches] = await Promise.all([
      Enrollment.find({ course: course._id }).populate('student', 'name email phone isActive').populate('batch', 'name code'),
      Batch.find({ courses: course._id }).select('name code status students'),
    ]);
    res.json({ course, enrollments, batches });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createCourse = async (req, res) => {
  try {
    const {
      title,
      code,
      description,
      category,
      program,
      duration,
      fee,
      classType = 'group',
      maxStudentsPerSession,
      status,
      assignedTeachers,
      modules,
    } = req.body;
    if (!title || !code) return res.status(400).json({ message: 'Title and course code are required.' });

    let thumbnail = req.body.thumbnail || '';
    if (req.file) {
      const uploaded = await persistUploadedFile(req.file, 'ruzann/courses');
      thumbnail = uploaded.url;
    }

    const resolvedClassType = classType === 'one_to_one' ? 'one_to_one' : 'group';
    const resolvedMax =
      resolvedClassType === 'one_to_one' ? 1 : Math.max(2, Number(maxStudentsPerSession) || 100);
    const teacherIds = Array.isArray(assignedTeachers) ? assignedTeachers : [];

    const course = await Course.create({
      title,
      code: code.toUpperCase().trim(),
      description: description || '',
      thumbnail,
      category: category || 'General',
      program: program || undefined,
      duration: duration || '12 Weeks',
      fee: Number(fee) || 0,
      classType: resolvedClassType,
      maxStudentsPerSession: resolvedMax,
      status: status || 'published',
      assignedTeachers: teacherIds,
      modules: Array.isArray(modules) ? modules : [],
    });

    if (teacherIds.length > 0) {
      const notif = await Notification.create({
        title: `New Course Assigned: ${course.title}`,
        message: `You have been assigned to "${course.title}" (${resolvedClassType === 'one_to_one' ? '1:1 Personal Classes' : 'Group Classes'}).`,
        type: 'course',
        targetType: 'user',
        targetUsers: teacherIds,
        link: '/teacher/classes',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), notif);
      await dispatchAutomatedWhatsApp({
        userIds: teacherIds,
        role: 'teacher',
        category: 'teacher_course_assigned',
        preferenceKey: 'classes',
        text: `New Course Assigned: "${course.title}" (${resolvedClassType === 'one_to_one' ? '1:1 Personal' : 'Group'}). Check your Ruzann Teacher Portal.`,
        course: course._id,
        idempotencyPrefix: `course-assign-${course._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    await logActivity({
      user: req.user._id,
      action: 'CREATE_COURSE',
      entityType: 'Course',
      entityId: course._id,
      details: `Created ${resolvedClassType} course ${course.title}`,
      req,
    });

    res.status(201).json({ course });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found.' });

    const prevTeachers = new Set((course.assignedTeachers || []).map(String));
    const fields = [
      'title',
      'description',
      'category',
      'program',
      'duration',
      'fee',
      'classType',
      'maxStudentsPerSession',
      'status',
      'assignedTeachers',
      'modules',
      'thumbnail',
    ];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) course[f] = req.body[f];
    });
    if (course.classType === 'one_to_one') {
      course.maxStudentsPerSession = 1;
    }
    if (req.file) {
      const uploaded = await persistUploadedFile(req.file, 'ruzann/courses');
      course.thumbnail = uploaded.url;
    }
    await course.save();

    if (Array.isArray(req.body.assignedTeachers)) {
      const newlyAdded = req.body.assignedTeachers.filter((id) => !prevTeachers.has(String(id)));
      if (newlyAdded.length > 0) {
        const notif = await Notification.create({
          title: `Course Assigned: ${course.title}`,
          message: `You have been assigned to teach "${course.title}".`,
          type: 'course',
          targetType: 'user',
          targetUsers: newlyAdded,
          link: '/teacher/classes',
          createdBy: req.user._id,
        });
        emitNotification(req.app.get('io'), notif);
        await dispatchAutomatedWhatsApp({
          userIds: newlyAdded,
          role: 'teacher',
          category: 'teacher_course_assigned',
          preferenceKey: 'classes',
          text: `New Course Assigned: "${course.title}". Check your Ruzann Teacher Portal.`,
          course: course._id,
          idempotencyPrefix: `course-assign-upd-${course._id}-${Date.now()}`,
          sentBy: req.user._id,
          io: req.app.get('io'),
        });
      }
    }

    res.json({ course });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found.' });
    res.json({ message: 'Course deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadStudyMaterial = async (req, res) => {
  try {
    const { title, description, batchId } = req.body;
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found.' });

    if (
      req.user.role === 'teacher' &&
      !course.assignedTeachers.some((t) => String(t) === String(req.user._id))
    ) {
      return res.status(403).json({ message: 'Not assigned to this course.' });
    }

    if (!req.file && !req.body.fileUrl) {
      return res.status(400).json({ message: 'Please attach a file or provide a file URL.' });
    }

    let fileData = { url: req.body.fileUrl, fileType: 'link', fileSize: 0 };
    if (req.file) {
      fileData = await persistUploadedFile(req.file, 'ruzann/materials');
    }

    course.materials.push({
      title: title || req.file?.originalname || 'Study Material',
      description: description || '',
      fileUrl: fileData.url,
      fileType: fileData.fileType,
      fileSize: fileData.fileSize,
      batch: batchId || undefined,
      uploadedBy: req.user._id,
    });

    await course.save();
    res.status(201).json({ materials: course.materials });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteStudyMaterial = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found.' });
    course.materials = course.materials.filter((m) => String(m._id) !== String(req.params.materialId));
    await course.save();
    res.json({ materials: course.materials });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

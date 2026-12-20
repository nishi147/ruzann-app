import Batch from '../models/Batch.js';
import StudentProfile from '../models/StudentProfile.js';
import Enrollment from '../models/Enrollment.js';
import Notification from '../models/Notification.js';
import { logActivity, emitNotification } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

export const getBatches = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'teacher') filter.teachers = req.user._id;
    if (req.user.role === 'student') filter.students = req.user._id;
    if (req.query.status) filter.status = req.query.status;

    const batches = await Batch.find(filter)
      .populate('program', 'name gradeRange')
      .populate('courses', 'title code')
      .populate('teachers', 'name email avatar')
      .populate('students', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({ batches });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createBatch = async (req, res) => {
  try {
    const { name, code, program, courses = [], teachers = [], students = [], startDate, endDate, maxCapacity, scheduleSummary, status } = req.body;
    if (!name || !code || !startDate || !endDate) {
      return res.status(400).json({ message: 'Name, code, start date, and end date are required.' });
    }

    const batch = await Batch.create({
      name,
      code: code.toUpperCase().trim(),
      program: program || undefined,
      courses,
      teachers,
      students,
      startDate,
      endDate,
      maxCapacity: Number(maxCapacity) || 40,
      scheduleSummary: scheduleSummary || '',
      status: status || 'active',
    });

    if (students.length > 0) {
      await StudentProfile.updateMany({ user: { $in: students } }, { batch: batch._id, ...(program ? { program } : {}) });
      for (const sId of students) {
        for (const cId of courses) {
          await Enrollment.findOneAndUpdate(
            { student: sId, course: cId },
            { student: sId, course: cId, batch: batch._id },
            { upsert: true }
          );
        }
      }
    }

    await logActivity({
      user: req.user._id,
      action: 'CREATE_BATCH',
      entityType: 'Batch',
      entityId: batch._id,
      details: `Created batch ${batch.name}`,
      req,
    });

    if (teachers.length > 0) {
      const tNotif = await Notification.create({
        title: `New Batch Assigned: ${batch.name}`,
        message: `You have been assigned to teach batch ${batch.name} (${batch.code}).`,
        type: 'system',
        targetType: 'user',
        targetUsers: teachers,
        link: '/teacher/batches',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), tNotif);
      await dispatchAutomatedWhatsApp({
        userIds: teachers,
        role: 'teacher',
        category: 'teacher_batch_assigned',
        preferenceKey: 'classes',
        text: `RUZANN Teacher Assignment: You have been assigned to batch "${batch.name}" (${batch.code}).`,
        batch: batch._id,
        idempotencyPrefix: `batch-t-${batch._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    if (students.length > 0) {
      const sNotif = await Notification.create({
        title: `Batch Assigned: ${batch.name}`,
        message: `You have been added to batch ${batch.name} (${batch.code}).`,
        type: 'system',
        targetType: 'user',
        targetUsers: students,
        link: '/student/courses',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), sNotif);
      await dispatchAutomatedWhatsApp({
        userIds: students,
        role: 'student',
        category: 'batch_assigned',
        preferenceKey: 'classes',
        text: `RUZANN Batch Enrollment: You have been enrolled in batch "${batch.name}" (${batch.code}).`,
        batch: batch._id,
        idempotencyPrefix: `batch-s-${batch._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    res.status(201).json({ batch });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateBatch = async (req, res) => {
  try {
    const existingBatch = await Batch.findById(req.params.id).select('teachers students');
    if (!existingBatch) return res.status(404).json({ message: 'Batch not found.' });
    const prevTeacherIds = new Set((existingBatch.teachers || []).map((id) => String(id)));
    const prevStudentIds = new Set((existingBatch.students || []).map((id) => String(id)));

    const batch = await Batch.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('program', 'name')
      .populate('courses', 'title code')
      .populate('teachers', 'name email')
      .populate('students', 'name email');
    if (!batch) return res.status(404).json({ message: 'Batch not found.' });

    if (Array.isArray(req.body.teachers)) {
      const addedTeachers = req.body.teachers.filter((id) => !prevTeacherIds.has(String(id)));
      if (addedTeachers.length > 0) {
        const tNotif = await Notification.create({
          title: `Batch Assigned: ${batch.name}`,
          message: `You have been assigned to teach batch ${batch.name}.`,
          type: 'system',
          targetType: 'user',
          targetUsers: addedTeachers,
          link: '/teacher/batches',
          createdBy: req.user._id,
        });
        emitNotification(req.app.get('io'), tNotif);
        await dispatchAutomatedWhatsApp({
          userIds: addedTeachers,
          role: 'teacher',
          category: 'teacher_batch_assigned',
          preferenceKey: 'classes',
          text: `RUZANN Teacher Assignment: You have been assigned to batch "${batch.name}".`,
          batch: batch._id,
          idempotencyPrefix: `batch-addt-${batch._id}-${Date.now()}`,
          sentBy: req.user._id,
          io: req.app.get('io'),
        });
      }
    }

    if (Array.isArray(req.body.students)) {
      await StudentProfile.updateMany(
        { batch: batch._id, user: { $nin: req.body.students } },
        { $unset: { batch: 1 } }
      );
      if (Array.isArray(batch.courses)) {
        for (const sId of req.body.students) {
          await StudentProfile.updateOne({ user: sId }, { batch: batch._id, ...(batch.program ? { program: batch.program } : {}) });
          for (const c of batch.courses) {
            await Enrollment.findOneAndUpdate(
              { student: sId, course: c._id },
              { student: sId, course: c._id, batch: batch._id },
              { upsert: true }
            );
          }
        }
      }
      const addedStudents = req.body.students.filter((id) => !prevStudentIds.has(String(id)));
      if (addedStudents.length > 0) {
        await dispatchAutomatedWhatsApp({
          userIds: addedStudents,
          role: 'student',
          category: 'batch_assigned',
          preferenceKey: 'classes',
          text: `RUZANN Batch Enrollment: You have been enrolled in batch "${batch.name}".`,
          batch: batch._id,
          idempotencyPrefix: `batch-adds-${batch._id}-${Date.now()}`,
          sentBy: req.user._id,
          io: req.app.get('io'),
        });
      }
    }

    res.json({ batch });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteBatch = async (req, res) => {
  try {
    const batch = await Batch.findByIdAndDelete(req.params.id);
    if (!batch) return res.status(404).json({ message: 'Batch not found.' });
    res.json({ message: 'Batch deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

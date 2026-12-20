import Attendance from '../models/Attendance.js';
import ClassSession from '../models/ClassSession.js';
import Batch from '../models/Batch.js';

export const getAttendance = async (req, res) => {
  try {
    const { batchId, classSessionId, courseId } = req.query;

    if (req.user.role === 'student') {
      const docs = await Attendance.find({ 'records.student': req.user._id })
        .populate('classSession', 'title subject date startTime endTime')
        .populate('course', 'title code')
        .populate('batch', 'name code')
        .sort({ date: -1 });

      let total = 0;
      let present = 0;
      let late = 0;
      let absent = 0;
      const courseMap = new Map();
      const history = [];

      docs.forEach((doc) => {
        const rec = doc.records.find((r) => String(r.student) === String(req.user._id));
        if (!rec) return;
        total += 1;
        if (rec.status === 'present') present += 1;
        else if (rec.status === 'late') late += 1;
        else absent += 1;

        const cId = String(doc.course?._id || 'unknown');
        if (!courseMap.has(cId)) {
          courseMap.set(cId, {
            courseId: cId,
            courseTitle: doc.course?.title || 'Course',
            total: 0,
            attended: 0,
          });
        }
        const cEntry = courseMap.get(cId);
        cEntry.total += 1;
        if (rec.status === 'present' || rec.status === 'late') cEntry.attended += 1;

        history.push({
          _id: doc._id,
          date: doc.date,
          classTitle: doc.classSession?.title || 'Class',
          courseTitle: doc.course?.title || 'Course',
          status: rec.status,
          remarks: rec.remarks,
        });
      });

      const courseWise = Array.from(courseMap.values()).map((c) => ({
        ...c,
        percentage: c.total > 0 ? Math.round((c.attended / c.total) * 100) : 100,
      }));

      const attended = present + late;
      const percentage = total > 0 ? Math.round((attended / total) * 100) : 100;

      return res.json({
        summary: { total, attended, missed: absent, late, percentage },
        courseWise,
        history,
      });
    }

    const filter = {};
    if (batchId) filter.batch = batchId;
    if (classSessionId) filter.classSession = classSessionId;
    if (courseId) filter.course = courseId;

    if (req.user.role === 'teacher') {
      const batches = await Batch.find({ teachers: req.user._id }).select('_id');
      if (!batchId) filter.batch = { $in: batches.map((b) => b._id) };
    }

    const attendance = await Attendance.find(filter)
      .populate('classSession', 'title subject date startTime')
      .populate('batch', 'name code')
      .populate('course', 'title code')
      .populate('records.student', 'name email avatar')
      .sort({ date: -1 });

    res.json({ attendance });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markAttendance = async (req, res) => {
  try {
    const { classSessionId, records } = req.body;
    if (!classSessionId || !Array.isArray(records)) {
      return res.status(400).json({ message: 'Class session and attendance records are required.' });
    }

    const session = await ClassSession.findById(classSessionId);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    const attendance = await Attendance.findOneAndUpdate(
      { classSession: classSessionId },
      {
        classSession: classSessionId,
        batch: session.batch,
        course: session.course,
        date: session.date,
        markedBy: req.user._id,
        records,
      },
      { new: true, upsert: true }
    ).populate('records.student', 'name email');

    res.status(201).json({ attendance });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateAttendance = async (req, res) => {
  try {
    const { records } = req.body;
    const attendance = await Attendance.findByIdAndUpdate(
      req.params.id,
      { records, markedBy: req.user._id },
      { new: true }
    ).populate('records.student', 'name email');
    if (!attendance) return res.status(404).json({ message: 'Attendance record not found.' });
    res.json({ attendance });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

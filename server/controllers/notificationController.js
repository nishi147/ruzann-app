import Notification from '../models/Notification.js';
import Batch from '../models/Batch.js';
import Enrollment from '../models/Enrollment.js';
import { emitNotification } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

export const getNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    let query = {};

    if (req.user.role !== 'admin') {
      const batches = await Batch.find({
        $or: [{ students: userId }, { teachers: userId }],
      }).select('_id');
      const enrollments = await Enrollment.find({ student: userId }).select('course');

      query = {
        $or: [
          { targetType: 'all' },
          { targetType: 'role', targetRole: req.user.role },
          { targetType: 'batch', targetBatch: { $in: batches.map((b) => b._id) } },
          { targetType: 'course', targetCourse: { $in: enrollments.map((e) => e.course) } },
          { targetType: 'user', targetUsers: userId },
        ],
      };
    }

    const notifications = await Notification.find(query)
      .populate('createdBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(50);

    const formatted = notifications.map((n) => ({
      ...n.toObject(),
      isRead: n.readBy.some((id) => String(id) === String(userId)),
    }));

    const unreadCount = formatted.filter((n) => !n.isRead).length;
    res.json({ notifications: formatted, unreadCount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createNotification = async (req, res) => {
  try {
    const { title, message, type, targetType, targetRole, targetBatch, targetCourse, targetUsers, link } = req.body;
    if (!title || !message) {
      return res.status(400).json({ message: 'Title and message are required.' });
    }

    const notification = await Notification.create({
      title,
      message,
      type: type || 'announcement',
      targetType: targetType || 'all',
      targetRole: targetRole || undefined,
      targetBatch: targetBatch || undefined,
      targetCourse: targetCourse || undefined,
      targetUsers: Array.isArray(targetUsers) ? targetUsers : [],
      link: link || '',
      createdBy: req.user._id,
    });

    emitNotification(req.app.get('io'), notification);

    if (req.body.sendWhatsApp === true && req.user.role === 'admin') {
      await dispatchAutomatedWhatsApp({
        userIds: targetType === 'user' ? notification.targetUsers : [],
        batchId: targetType === 'batch' ? notification.targetBatch : null,
        role: targetType === 'role' ? notification.targetRole : null,
        category: 'announcement',
        preferenceKey: 'announcements',
        text: `RUZANN Announcement — ${title}: ${message}`,
        batch: targetBatch || undefined,
        course: targetCourse || undefined,
        idempotencyPrefix: `notif-wa-${notification._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    res.status(201).json({ notification });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markAsRead = async (req, res) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, {
      $addToSet: { readBy: req.user._id },
    });
    res.json({ message: 'Marked as read.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany({}, { $addToSet: { readBy: req.user._id } });
    res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

import WhatsAppMessageLog from '../models/WhatsAppMessageLog.js';
import WhatsAppTemplate from '../models/WhatsAppTemplate.js';
import User from '../models/User.js';
import Batch from '../models/Batch.js';
import ClassSession from '../models/ClassSession.js';
import Assignment from '../models/Assignment.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { logActivity } from '../utils/helpers.js';
import {
  getZomoConfig,
  sendWhatsAppMessage,
  dispatchAutomatedWhatsApp,
  formatInternationalPhone,
} from '../utils/zomoWhatsapp.js';

const DEFAULT_TEMPLATES = [
  {
    name: 'Class Scheduled',
    category: 'class',
    messageType: 'text',
    body: 'Hello {{name}}, your class "{{className}}" with {{teacherName}} is scheduled on {{date}} at {{time}}. Join via Ruzann Classroom: {{meetingLink}}',
    variables: ['name', 'className', 'teacherName', 'date', 'time', 'meetingLink'],
  },
  {
    name: 'Class Reminder',
    category: 'class',
    messageType: 'text',
    body: 'Reminder: "{{className}}" starts soon at {{time}} on {{date}}. Join here: {{meetingLink}}',
    variables: ['className', 'time', 'date', 'meetingLink'],
  },
  {
    name: 'Assignment Published',
    category: 'assignment',
    messageType: 'text',
    body: 'New Assignment: "{{title}}" has been posted. Deadline: {{deadline}}. Check your Ruzann portal.',
    variables: ['title', 'deadline'],
  },
];

/**
 * GET /api/whatsapp/overview
 * Super Admin ONLY: stats, ZoMo configuration status, logs, templates, and recipients.
 */
export const getWhatsAppOverview = async (req, res) => {
  try {
    const { status, messageType, category, search = '', limit = 100 } = req.query;

    // Ensure baseline templates exist
    const tplCount = await WhatsAppTemplate.countDocuments();
    if (tplCount === 0) {
      await WhatsAppTemplate.insertMany(DEFAULT_TEMPLATES).catch(() => {});
    }

    const logFilter = {};
    if (status && status !== 'all') logFilter.status = status;
    if (messageType && messageType !== 'all') logFilter.messageType = messageType;
    if (category && category !== 'all') logFilter.category = category;
    if (search) {
      logFilter.$or = [
        { recipientName: { $regex: search, $options: 'i' } },
        { recipientPhone: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
      ];
    }

    const [totalSent, deliveredCount, readCount, failedCount, logs, templates, users, batches, settings] =
      await Promise.all([
        WhatsAppMessageLog.countDocuments({ status: { $in: ['sent', 'delivered', 'read'] } }),
        WhatsAppMessageLog.countDocuments({ status: { $in: ['delivered', 'read'] } }),
        WhatsAppMessageLog.countDocuments({ status: 'read' }),
        WhatsAppMessageLog.countDocuments({ status: 'failed' }),
        WhatsAppMessageLog.find(logFilter)
          .populate('recipientUser', 'name email role')
          .populate('sentBy', 'name')
          .sort({ createdAt: -1 })
          .limit(Number(limit)),
        WhatsAppTemplate.find().sort({ createdAt: -1 }),
        User.find({ isActive: true }).select('name email phone role whatsappOptIn whatsappPreferences').sort({ name: 1 }),
        Batch.find().select('name code students teachers'),
        PlatformSettings.findOne().select('whatsappNotificationsEnabled'),
      ]);

    const cfg = getZomoConfig();

    res.json({
      config: {
        configured: cfg.configured,
        baseUrl: cfg.baseUrl,
        sendEndpoint: cfg.sendEndpoint,
        wabaName: cfg.wabaName,
        senderNumber: cfg.senderNumber,
        whatsappNotificationsEnabled: Boolean(settings?.whatsappNotificationsEnabled),
      },
      stats: {
        totalSent,
        deliveredCount,
        readCount,
        failedCount,
        totalLogs: await WhatsAppMessageLog.countDocuments(),
      },
      logs,
      templates,
      users,
      batches,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/whatsapp/send
 * Super Admin: full targeting + manual phone + bulk.
 * Teacher: permitted only for students inside batches taught by the teacher.
 */
export const sendWhatsApp = async (req, res) => {
  try {
    const {
      targetType = 'single',
      recipientIds = [],
      batchId = '',
      manualPhone = '',
      manualName = '',
      messageType = 'text',
      text = '',
      mediaUrl = '',
      mediaUrls = [],
      filename = '',
      location = null,
      templateName = '',
      confirmBulk = false,
      category = 'admin_manual',
    } = req.body;

    if (messageType === 'text' && !text.trim()) {
      return res.status(400).json({ message: 'Message text is required.' });
    }
    if (['image', 'document', 'audio', 'video'].includes(messageType) && !mediaUrl.trim()) {
      return res.status(400).json({ message: `Media URL is required for ${messageType} messages.` });
    }
    if (messageType === 'media_urls' && (!Array.isArray(mediaUrls) || mediaUrls.length === 0)) {
      return res.status(400).json({ message: 'Provide at least one media URL.' });
    }
    if (messageType === 'location' && (!location?.latitude || !location?.longitude)) {
      return res.status(400).json({ message: 'Latitude and longitude are required for location messages.' });
    }

    // Teacher RBAC enforcement
    if (req.user.role === 'teacher') {
      if (!['single', 'selected', 'batch'].includes(targetType)) {
        return res.status(403).json({ message: 'Teachers can only message students in their assigned batches.' });
      }
      const teacherBatches = await Batch.find({ teachers: req.user._id }).select('_id students');
      const allowedBatchIds = new Set(teacherBatches.map((b) => String(b._id)));
      const allowedStudentIds = new Set();
      teacherBatches.forEach((b) => (b.students || []).forEach((s) => allowedStudentIds.add(String(s))));

      if (targetType === 'batch' && !allowedBatchIds.has(String(batchId))) {
        return res.status(403).json({ message: 'You are not assigned to this batch.' });
      }
      if (['single', 'selected'].includes(targetType)) {
        const allAllowed = recipientIds.every((id) => allowedStudentIds.has(String(id)));
        if (!allAllowed) {
          return res.status(403).json({ message: 'You can only message students enrolled in your own batches.' });
        }
      }
    }

    let targets = [];
    if (targetType === 'manual_phone') {
      if (!manualPhone) return res.status(400).json({ message: 'Phone number is required.' });
      targets = [{ _id: null, name: manualName || 'Recipient', phone: manualPhone, role: 'other' }];
    } else if (targetType === 'single' || targetType === 'selected') {
      if (!Array.isArray(recipientIds) || recipientIds.length === 0) {
        return res.status(400).json({ message: 'Please select at least one recipient.' });
      }
      targets = await User.find({ _id: { $in: recipientIds }, isActive: true }).select('name phone role whatsappOptIn');
    } else if (targetType === 'batch') {
      if (!batchId) return res.status(400).json({ message: 'Please select a batch.' });
      const b = await Batch.findById(batchId).select('students');
      if (!b) return res.status(404).json({ message: 'Batch not found.' });
      targets = await User.find({ _id: { $in: b.students || [] }, isActive: true }).select('name phone role whatsappOptIn');
    } else if (targetType === 'all_students') {
      targets = await User.find({ role: 'student', isActive: true }).select('name phone role whatsappOptIn');
    } else if (targetType === 'all_teachers') {
      targets = await User.find({ role: 'teacher', isActive: true }).select('name phone role whatsappOptIn');
    } else if (targetType === 'all') {
      targets = await User.find({ role: { $in: ['student', 'teacher'] }, isActive: true }).select('name phone role whatsappOptIn');
    }

    // Deduplicate targets by international phone & skip missing phones
    const uniqueTargets = [];
    const seenPhones = new Set();
    for (const t of targets) {
      const p = formatInternationalPhone(t.phone);
      if (!p || seenPhones.has(p)) continue;
      seenPhones.add(p);
      uniqueTargets.push({ ...t.toObject?.() || t, normalizedPhone: p });
    }

    if (uniqueTargets.length === 0) {
      return res.status(400).json({ message: 'No recipients with valid phone numbers found.' });
    }

    // Safe bulk-send confirmation check
    if (uniqueTargets.length > 1 && !confirmBulk) {
      return res.status(400).json({
        requiresConfirmation: true,
        recipientCount: uniqueTargets.length,
        message: `Confirm bulk WhatsApp send to ${uniqueTargets.length} recipients.`,
      });
    }

    const results = [];
    for (const t of uniqueTargets) {
      const renderedText = text.replace(/\{\{name\}\}/gi, t.name || 'User');
      const r = await sendWhatsAppMessage({
        recipientUser: t._id || null,
        recipientName: t.name || '',
        recipientPhone: t.normalizedPhone,
        recipientRole: t.role || 'other',
        messageType,
        category,
        templateName,
        text: renderedText,
        mediaUrl,
        mediaUrls,
        filename,
        location,
        sentBy: req.user._id,
        batch: batchId || null,
        io: req.app.get('io'),
      });
      results.push(r);
    }

    const sentCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success && !r.skipped).length;

    await logActivity({
      user: req.user._id,
      action: 'SEND_WHATSAPP_MESSAGE',
      entityType: 'WhatsAppMessageLog',
      details: `Dispatched ${messageType} to ${uniqueTargets.length} recipient(s) (sent: ${sentCount}, failed: ${failedCount})`,
      req,
    });

    res.json({
      totalRecipients: uniqueTargets.length,
      sentCount,
      failedCount,
      results: results.map((r) => ({
        status: r.log?.status,
        phone: r.log?.recipientPhone,
        error: r.error || r.log?.errorMessage || '',
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTemplates = async (req, res) => {
  try {
    const templates = await WhatsAppTemplate.find().sort({ createdAt: -1 });
    res.json({ templates });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createTemplate = async (req, res) => {
  try {
    const { name, category, messageType, body, variables = [] } = req.body;
    if (!name || !body) return res.status(400).json({ message: 'Template name and body are required.' });
    const template = await WhatsAppTemplate.create({
      name,
      category: category || 'announcement',
      messageType: messageType || 'text',
      body,
      variables,
      createdBy: req.user._id,
    });
    res.status(201).json({ template });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteTemplate = async (req, res) => {
  try {
    await WhatsAppTemplate.findByIdAndDelete(req.params.id);
    res.json({ message: 'Template deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * PUT /api/whatsapp/preferences
 * Allows authenticated users to manage their own opt-in/preferences, or Admin to manage any user's consent.
 */
export const updateWhatsAppPreferences = async (req, res) => {
  try {
    const { userId, whatsappOptIn, whatsappPreferences } = req.body;
    const targetId = req.user.role === 'admin' && userId ? userId : req.user._id;

    const user = await User.findById(targetId);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (whatsappOptIn !== undefined) user.whatsappOptIn = Boolean(whatsappOptIn);
    if (whatsappPreferences && typeof whatsappPreferences === 'object') {
      user.whatsappPreferences = {
        classes: whatsappPreferences.classes ?? user.whatsappPreferences?.classes ?? true,
        assignments: whatsappPreferences.assignments ?? user.whatsappPreferences?.assignments ?? true,
        announcements: whatsappPreferences.announcements ?? user.whatsappPreferences?.announcements ?? true,
      };
    }
    await user.save({ validateBeforeSave: false });

    const obj = user.toObject();
    delete obj.password;
    res.json({ user: obj });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/whatsapp/reminders/dispatch
 * Super Admin ONLY: Safely dispatches upcoming class reminders & approaching assignment deadlines
 * with deterministic idempotency keys to avoid duplicate sends.
 */
export const dispatchScheduledReminders = async (req, res) => {
  try {
    const now = new Date();
    const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const inTwentyFourHours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [upcomingClasses, upcomingAssignments] = await Promise.all([
      ClassSession.find({
        status: 'scheduled',
        scheduledStart: { $gte: now, $lte: inTwoHours },
      })
        .populate('teacher', 'name')
        .populate('batch', 'name students'),
      Assignment.find({
        status: 'active',
        deadline: { $gte: now, $lte: inTwentyFourHours },
      }).populate('batch', 'name students'),
    ]);

    let classRemindersSent = 0;
    let assignmentRemindersSent = 0;

    for (const cls of upcomingClasses) {
      const targets =
        cls.classType === 'one_to_one' && cls.assignedStudent
          ? [cls.assignedStudent]
          : cls.batch?.students || [];
      const resList = await dispatchAutomatedWhatsApp({
        userIds: [...targets, cls.teacher?._id].filter(Boolean),
        category: 'class_reminder',
        preferenceKey: 'classes',
        text: `Reminder: Class "${cls.title}" (${cls.subject}) with ${cls.teacher?.name || 'Instructor'} starts at ${cls.startTime}. Join inside Ruzann Classroom.`,
        batch: cls.batch?._id,
        course: cls.course,
        idempotencyPrefix: `class-reminder-${cls._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
      classRemindersSent += resList.filter((r) => r.success).length;
    }

    for (const asg of upcomingAssignments) {
      const resList = await dispatchAutomatedWhatsApp({
        userIds: asg.batch?.students || [],
        category: 'assignment_deadline',
        preferenceKey: 'assignments',
        text: `Deadline Approaching: Assignment "${asg.title}" is due on ${new Date(asg.deadline).toLocaleDateString()}. Submit on your Ruzann portal.`,
        batch: asg.batch?._id,
        course: asg.course,
        idempotencyPrefix: `assignment-deadline-${asg._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
      assignmentRemindersSent += resList.filter((r) => r.success).length;
    }

    res.json({
      upcomingClassesChecked: upcomingClasses.length,
      upcomingAssignmentsChecked: upcomingAssignments.length,
      classRemindersSent,
      assignmentRemindersSent,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

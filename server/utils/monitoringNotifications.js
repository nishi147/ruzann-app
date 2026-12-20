import Notification from '../models/Notification.js';
import PlatformSettings from '../models/PlatformSettings.js';
import User from '../models/User.js';
import { emitNotification } from './helpers.js';
import { sendWhatsAppMessage } from './zomoWhatsapp.js';

/**
 * Dispatches WhatsApp message via ZoMo API ONLY when enabled in PlatformSettings
 * and user has explicitly opted in.
 */
const sendWhatsAppIfConsented = async ({ userIds = [], title, message, type = 'monitoring', io = null }) => {
  try {
    const settings = await PlatformSettings.findOne().select('whatsappNotificationsEnabled');
    if (!settings?.whatsappNotificationsEnabled) return;

    const recipients = await User.find({
      _id: { $in: userIds },
      whatsappOptIn: true,
      phone: { $ne: '' },
    }).select('name phone role');

    for (const user of recipients) {
      await sendWhatsAppMessage({
        recipientUser: user._id,
        recipientName: user.name,
        recipientPhone: user.phone,
        recipientRole: user.role,
        messageType: 'text',
        category: type,
        text: `${title}\n${message}`,
        io,
      });
    }
  } catch (err) {
    console.warn('WhatsApp notification skipped:', err.message);
  }
};

export const notifyTeacherAndAdmins = async ({
  io = null,
  teacherId = null,
  adminNotify = false,
  title,
  message,
  type = 'monitoring',
  teacherLink = '/teacher/class-performance',
  adminLink = '/admin/monitoring',
  createdBy = null,
}) => {
  try {
    if (teacherId) {
      const tNotif = await Notification.create({
        title,
        message,
        type,
        targetType: 'user',
        targetUsers: [teacherId],
        link: teacherLink,
        createdBy,
      });
      emitNotification(io, tNotif);
      await sendWhatsAppIfConsented({ userIds: [teacherId], title, message, type, io });
    }

    if (adminNotify) {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      const adminIds = admins.map((a) => a._id);
      const aNotif = await Notification.create({
        title,
        message,
        type,
        targetType: 'role',
        targetRole: 'admin',
        link: adminLink,
        createdBy,
      });
      emitNotification(io, aNotif);
      if (adminIds.length > 0) {
        await sendWhatsAppIfConsented({ userIds: adminIds, title, message, type, io });
      }
    }
  } catch (err) {
    console.error('Monitoring notification error:', err.message);
  }
};

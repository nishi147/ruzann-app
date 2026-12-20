import ActivityLog from '../models/ActivityLog.js';

export const logActivity = async ({ user, action, entityType = '', entityId = null, details = '', req = null }) => {
  try {
    await ActivityLog.create({
      user: user?._id || user || null,
      action,
      entityType,
      entityId,
      details,
      ipAddress: req?.ip || '',
    });
  } catch (err) {
    console.error('ActivityLog error:', err.message);
  }
};

export const emitNotification = (io, notification) => {
  if (!io || !notification) return;
  if (notification.targetType === 'all') {
    io.emit('notification:new', notification);
  } else if (notification.targetType === 'role' && notification.targetRole) {
    io.to(`role:${notification.targetRole}`).emit('notification:new', notification);
  } else if (notification.targetType === 'batch' && notification.targetBatch) {
    io.to(`batch:${notification.targetBatch}`).emit('notification:new', notification);
  } else if (notification.targetType === 'user' && Array.isArray(notification.targetUsers)) {
    notification.targetUsers.forEach((uid) => {
      io.to(`user:${uid}`).emit('notification:new', notification);
    });
  } else {
    io.emit('notification:new', notification);
  }
};

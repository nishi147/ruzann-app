import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['assignment', 'class', 'announcement', 'feedback', 'course', 'system', 'monitoring', 'penalty'],
      default: 'announcement',
    },
    targetType: {
      type: String,
      enum: ['all', 'role', 'batch', 'course', 'user'],
      default: 'all',
    },
    targetRole: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
    },
    targetBatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
    },
    targetCourse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
    },
    targetUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    link: {
      type: String,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

notificationSchema.index({ targetType: 1, createdAt: -1 });
notificationSchema.index({ targetUsers: 1 });
notificationSchema.index({ targetBatch: 1 });

export default mongoose.model('Notification', notificationSchema);

import mongoose from 'mongoose';

const classSessionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Class title is required'],
      trim: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    classType: {
      type: String,
      enum: ['one_to_one', 'group'],
      default: 'group',
    },
    assignedStudent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    maxParticipants: {
      type: Number,
      default: 100,
      min: 1,
    },
    meetingUrl: {
      type: String,
      default: '',
    },
    date: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    scheduledStart: {
      type: Date,
    },
    scheduledEnd: {
      type: Date,
    },
    scheduledDuration: {
      type: Number,
      default: 60,
      min: 1,
    },
    livekitRoomId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    actualStart: {
      type: Date,
    },
    actualEnd: {
      type: Date,
    },
    teacherFirstJoin: {
      type: Date,
    },
    teacherLastLeave: {
      type: Date,
    },
    actualTeacherDuration: {
      type: Number,
      default: 0,
      min: 0,
    },
    rawTeacherDuration: {
      type: Number,
      default: 0,
      min: 0,
    },
    graceCreditMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    durationShortfall: {
      type: Number,
      default: 0,
      min: 0,
    },
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    hadTechnicalDisconnection: {
      type: Boolean,
      default: false,
    },
    reconnectionCount: {
      type: Number,
      default: 0,
    },
    trackingStatus: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed', 'incomplete_data', 'not_configured'],
      default: 'not_started',
    },
    meetingLink: {
      type: String,
      default: '',
    },
    recordingUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    cancelledAt: {
      type: Date,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    cancelledByRole: {
      type: String,
      enum: ['', 'teacher', 'admin'],
      default: '',
    },
    cancellationReason: {
      type: String,
      default: '',
      trim: true,
    },
    cancellationNoticeMinutes: {
      type: Number,
    },
    cancellationType: {
      type: String,
      enum: ['', 'early', 'late', 'admin_cancelled'],
      default: '',
    },
    cancellationReviewStatus: {
      type: String,
      enum: ['none', 'not_required', 'pending_review', 'reviewed'],
      default: 'none',
    },
    rescheduleCount: {
      type: Number,
      default: 0,
    },
    lastRescheduledAt: {
      type: Date,
    },
    lastRescheduledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    rescheduleRequests: [
      {
        requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        requestedDate: { type: Date },
        requestedStartTime: { type: String, default: '' },
        requestedEndTime: { type: String, default: '' },
        reason: { type: String, default: '' },
        status: { type: String, enum: ['pending', 'approved', 'declined'], default: 'pending' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    archivedByRole: {
      type: String,
      enum: ['', 'teacher', 'admin'],
      default: '',
    },
    deletionReason: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

classSessionSchema.index({ batch: 1, date: 1 });
classSessionSchema.index({ teacher: 1, date: 1 });
classSessionSchema.index({ status: 1, trackingStatus: 1 });

export default mongoose.model('ClassSession', classSessionSchema);

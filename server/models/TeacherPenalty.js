import mongoose from 'mongoose';

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    status: { type: String, required: true },
    fineAmount: { type: Number, default: 0 },
    remarks: { type: String, default: '' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const teacherPenaltySchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    classSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSession',
      required: true,
      index: true,
    },
    reviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TeacherClassReview',
    },
    shortfallMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    fineAmount: {
      type: Number,
      required: [true, 'Fine amount must be entered manually by Super Admin'],
      min: 0,
    },
    reason: {
      type: String,
      required: [true, 'Reason for penalty is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'waived', 'reversed', 'settled'],
      default: 'approved',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    approvedAt: {
      type: Date,
      default: Date.now,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reversedAt: {
      type: Date,
    },
    reversalReason: {
      type: String,
      default: '',
    },
    adminRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    auditTrail: {
      type: [auditEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

teacherPenaltySchema.index({ teacherId: 1, status: 1, createdAt: -1 });

export default mongoose.model('TeacherPenalty', teacherPenaltySchema);

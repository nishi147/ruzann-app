import mongoose from 'mongoose';

const decisionEntrySchema = new mongoose.Schema(
  {
    decision: {
      type: String,
      enum: ['none', 'no_penalty', 'excused', 'warning', 'fine_imposed', 'makeup_required', 'further_review'],
      required: true,
    },
    remarks: { type: String, default: '' },
    fineAmount: { type: Number, default: 0 },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: { type: Date, default: Date.now },
    action: { type: String, default: 'reviewed' },
  },
  { _id: false }
);

const teacherClassReviewSchema = new mongoose.Schema(
  {
    classSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSession',
      required: true,
      unique: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewType: {
      type: String,
      enum: ['duration', 'cancellation'],
      default: 'duration',
    },
    teacherExplanation: {
      type: String,
      default: '',
      trim: true,
    },
    explanationCategory: {
      type: String,
      enum: ['', 'internet_issue', 'emergency', 'early_end_approved', 'student_attendance', 'technical_problem', 'other'],
      default: '',
    },
    supportingDetails: {
      type: String,
      default: '',
      trim: true,
    },
    explanationSubmittedAt: {
      type: Date,
    },
    technicalIssue: {
      type: Boolean,
      default: false,
    },
    reviewStatus: {
      type: String,
      enum: ['not_required', 'pending_review', 'explanation_submitted', 'reviewed', 'incomplete_data'],
      default: 'pending_review',
    },
    adminDecision: {
      type: String,
      enum: ['none', 'no_penalty', 'excused', 'warning', 'fine_imposed', 'makeup_required', 'further_review'],
      default: 'none',
    },
    adminRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    decisionHistory: {
      type: [decisionEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

teacherClassReviewSchema.index({ teacherId: 1, reviewStatus: 1 });

export default mongoose.model('TeacherClassReview', teacherClassReviewSchema);

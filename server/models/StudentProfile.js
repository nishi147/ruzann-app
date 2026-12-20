import mongoose from 'mongoose';

const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    studentId: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    dateOfBirth: {
      type: Date,
    },
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
    },
    pendingBatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
    },
    batchApprovalStatus: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
    },
    country: {
      type: String,
      default: 'India',
      trim: true,
    },
    enrollmentDate: {
      type: Date,
      default: Date.now,
    },
    guardianName: {
      type: String,
      default: '',
      trim: true,
    },
    guardianPhone: {
      type: String,
      default: '',
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

studentProfileSchema.index({ batch: 1, program: 1 });

export default mongoose.model('StudentProfile', studentProfileSchema);

import mongoose from 'mongoose';

const classParticipantSessionSchema = new mongoose.Schema(
  {
    classSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSession',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    role: {
      type: String,
      enum: ['teacher', 'student', 'admin'],
      required: true,
    },
    participantIdentity: {
      type: String,
      required: true,
      trim: true,
    },
    participantSid: {
      type: String,
      default: '',
      trim: true,
    },
    joinTime: {
      type: Date,
      required: true,
    },
    leaveTime: {
      type: Date,
    },
    connectedDuration: {
      type: Number,
      default: 0,
      min: 0,
    },
    disconnectReason: {
      type: String,
      default: '',
    },
    isTechnicalDisconnect: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

classParticipantSessionSchema.index({ classSessionId: 1, role: 1, joinTime: 1 });
classParticipantSessionSchema.index({ classSessionId: 1, participantSid: 1 });

export default mongoose.model('ClassParticipantSession', classParticipantSessionSchema);

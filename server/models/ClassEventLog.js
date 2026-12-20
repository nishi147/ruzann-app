import mongoose from 'mongoose';

const classEventLogSchema = new mongoose.Schema(
  {
    classSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSession',
      required: true,
      index: true,
    },
    webhookEventId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
    },
    participantId: {
      type: String,
      default: '',
      trim: true,
    },
    eventTimestamp: {
      type: Date,
      required: true,
    },
    eventSource: {
      type: String,
      enum: ['livekit_webhook', 'server_api', 'system'],
      required: true,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

classEventLogSchema.index({ classSessionId: 1, eventTimestamp: 1 });

export default mongoose.model('ClassEventLog', classEventLogSchema);

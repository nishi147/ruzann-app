import mongoose from 'mongoose';

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    raw: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

const whatsappMessageLogSchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      index: true,
      sparse: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    recipientName: {
      type: String,
      default: '',
    },
    recipientPhone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    recipientRole: {
      type: String,
      enum: ['student', 'teacher', 'admin', 'other'],
      default: 'other',
    },
    messageType: {
      type: String,
      enum: ['text', 'image', 'document', 'audio', 'video', 'media_urls', 'location'],
      default: 'text',
    },
    category: {
      type: String,
      default: 'manual',
      trim: true,
      index: true,
    },
    templateName: {
      type: String,
      default: '',
    },
    content: {
      type: String,
      default: '',
    },
    mediaUrl: {
      type: String,
      default: '',
    },
    mediaUrls: {
      type: [String],
      default: [],
    },
    filename: {
      type: String,
      default: '',
    },
    location: {
      latitude: { type: String, default: '' },
      longitude: { type: String, default: '' },
      name: { type: String, default: '' },
      address: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: ['queued', 'sent', 'delivered', 'read', 'failed', 'skipped'],
      default: 'queued',
      index: true,
    },
    errorMessage: {
      type: String,
      default: '',
    },
    providerResponse: {
      type: mongoose.Schema.Types.Mixed,
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
    },
    deliveredAt: {
      type: Date,
    },
    readAt: {
      type: Date,
    },
    failedAt: {
      type: Date,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

whatsappMessageLogSchema.index({ createdAt: -1, status: 1 });

export default mongoose.model('WhatsAppMessageLog', whatsappMessageLogSchema);

import mongoose from 'mongoose';

const whatsappTemplateSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['class', 'assignment', 'student', 'teacher', 'admin', 'announcement'],
      default: 'announcement',
    },
    messageType: {
      type: String,
      enum: ['text', 'image', 'document', 'audio', 'video', 'media_urls', 'location'],
      default: 'text',
    },
    body: {
      type: String,
      required: true,
    },
    variables: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export default mongoose.model('WhatsAppTemplate', whatsappTemplateSchema);

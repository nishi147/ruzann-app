import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  type: { type: String, enum: ['video', 'reading', 'quiz', 'live'], default: 'reading' },
  contentUrl: { type: String, default: '' },
  contentText: { type: String, default: '' },
  durationMinutes: { type: Number, default: 30 },
  order: { type: Number, default: 0 },
});

const moduleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  order: { type: Number, default: 0 },
  lessons: [lessonSchema],
});

const studyMaterialSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    fileUrl: { type: String, required: true },
    fileType: { type: String, default: 'pdf' },
    fileSize: { type: Number, default: 0 },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    thumbnail: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
    },
    duration: {
      type: String,
      default: '12 Weeks',
    },
    fee: {
      type: Number,
      default: 0,
    },
    classType: {
      type: String,
      enum: ['one_to_one', 'group'],
      default: 'group',
    },
    maxStudentsPerSession: {
      type: Number,
      default: 100,
      min: 1,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
    },
    assignedTeachers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    modules: [moduleSchema],
    materials: [studyMaterialSchema],
  },
  { timestamps: true }
);

courseSchema.index({ program: 1, status: 1 });
courseSchema.index({ assignedTeachers: 1 });

export default mongoose.model('Course', courseSchema);

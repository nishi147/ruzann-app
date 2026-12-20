import mongoose from 'mongoose';

const platformSettingsSchema = new mongoose.Schema(
  {
    platformName: {
      type: String,
      default: 'RUZANN',
    },
    tagline: {
      type: String,
      default: 'Modern Learning Management System',
    },
    logoUrl: {
      type: String,
      default: '',
    },
    contactEmail: {
      type: String,
      default: 'support@ruzann.com',
    },
    contactPhone: {
      type: String,
      default: '+91 98765 43210',
    },
    allowStudentRegistration: {
      type: Boolean,
      default: true,
    },
    allowTeacherRegistration: {
      type: Boolean,
      default: false,
    },
    emailNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    defaultMaxBatchCapacity: {
      type: Number,
      default: 40,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    technicalGracePeriodMinutes: {
      type: Number,
      default: 2,
      min: 0,
      max: 15,
    },
    whatsappNotificationsEnabled: {
      type: Boolean,
      default: false,
    },
    cancellationNoticeHours: {
      type: Number,
      default: 4,
      min: 0,
      max: 72,
    },
    classroomEarlyJoinMinutes: {
      type: Number,
      default: 15,
      min: 0,
      max: 120,
    },
    teachersCanCancelClasses: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('PlatformSettings', platformSettingsSchema);

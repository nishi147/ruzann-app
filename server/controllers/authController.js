import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import StudentProfile from '../models/StudentProfile.js';
import TeacherProfile from '../models/TeacherProfile.js';
import Program from '../models/Program.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import PlatformSettings from '../models/PlatformSettings.js';
import Notification from '../models/Notification.js';
import { logActivity, emitNotification } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

const signToken = (id, rememberMe = false) => {
  const expiresIn = rememberMe
    ? process.env.JWT_REMEMBER_EXPIRES_IN || '30d'
    : process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn });
};

const sendAuthResponse = (res, user, profile, rememberMe = false, statusCode = 200) => {
  const token = signToken(user._id, rememberMe);
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

  res.cookie('ruzann_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge,
  });

  const userObj = user.toObject();
  delete userObj.password;

  res.status(statusCode).json({
    user: userObj,
    profile: profile || null,
  });
};

export const login = async (req, res) => {
  try {
    const { email, password, rememberMe } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is deactivated. Contact support.' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    let profile = null;
    if (user.role === 'student') {
      profile = await StudentProfile.findOne({ user: user._id })
        .populate('program', 'name gradeRange')
        .populate('batch', 'name code');
    } else if (user.role === 'teacher') {
      profile = await TeacherProfile.findOne({ user: user._id });
    }

    await logActivity({
      user: user._id,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user._id,
      details: `${user.role} logged in`,
      req,
    });

    sendAuthResponse(res, user, profile, Boolean(rememberMe), 200);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Login failed.' });
  }
};

export const register = async (req, res) => {
  try {
    const { name, email, password, phone, country = 'India', batchId, agreeTerms, whatsappOptIn } = req.body;
    if (!name || !email || !password || !phone || !country) {
      return res.status(400).json({ message: 'All required fields must be filled.' });
    }
    if (!agreeTerms) {
      return res.status(400).json({ message: 'You must agree to the Terms and Conditions and Privacy Policy.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const settings = (await PlatformSettings.findOne()) || {
      allowStudentRegistration: true,
    };

    if (!settings.allowStudentRegistration) {
      return res.status(403).json({ message: 'Student self-registration is currently disabled.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    let validBatch = null;
    if (batchId) {
      validBatch = await Batch.findOne({ _id: batchId, status: { $in: ['active', 'upcoming'] } });
      if (!validBatch) {
        return res.status(400).json({ message: 'Selected batch is not available for enrollment.' });
      }
    }

    // Security: public registration ALWAYS assigns student role regardless of payload
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone.trim(),
      role: 'student',
      whatsappOptIn: whatsappOptIn === undefined ? true : Boolean(whatsappOptIn),
    });

    const count = await StudentProfile.countDocuments();
    const profile = await StudentProfile.create({
      user: user._id,
      studentId: `RZN-STU-${String(count + 1001)}`,
      country: country.trim(),
      program: validBatch?.program || undefined,
      pendingBatch: validBatch?._id || undefined,
      batchApprovalStatus: validBatch ? 'pending' : 'none',
    });

    await logActivity({
      user: user._id,
      action: 'REGISTER',
      entityType: 'User',
      entityId: user._id,
      details: `New student registered${validBatch ? ` (pending batch: ${validBatch.name})` : ''}`,
      req,
    });

    const welcomeNotif = await Notification.create({
      title: 'Welcome to RUZANN Learning Portal!',
      message: validBatch
        ? `Your registration is complete. Batch ${validBatch.name} approval is pending.`
        : 'Your student account has been created successfully.',
      type: 'system',
      targetType: 'user',
      targetUsers: [user._id],
      link: '/student',
      createdBy: user._id,
    });
    emitNotification(req.app.get('io'), welcomeNotif);

    await dispatchAutomatedWhatsApp({
      userIds: [user._id],
      role: 'student',
      category: 'student_registered',
      preferenceKey: 'announcements',
      text: `Welcome to RUZANN, ${user.name}! Your student account (${profile.studentId}) is ready.${validBatch ? ` Requested batch: ${validBatch.name}.` : ''}`,
      batch: validBatch?._id || null,
      idempotencyPrefix: `stu-reg-${user._id}`,
      sentBy: user._id,
      io: req.app.get('io'),
    });

    sendAuthResponse(res, user, profile, false, 201);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Registration failed.' });
  }
};

export const logout = async (req, res) => {
  res.cookie('ruzann_token', '', {
    httpOnly: true,
    expires: new Date(0),
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ message: 'Logged out successfully.' });
};

export const getMe = async (req, res) => {
  try {
    let profile = null;
    if (req.user.role === 'student') {
      profile = await StudentProfile.findOne({ user: req.user._id })
        .populate('program', 'name gradeRange')
        .populate('batch', 'name code');
    } else if (req.user.role === 'teacher') {
      profile = await TeacherProfile.findOne({ user: req.user._id });
    }
    res.json({ user: req.user, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please provide your email address.' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.json({
        message: 'If an account with that email exists, a reset token has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    res.json({
      message: 'Password reset token generated. Use it within 30 minutes.',
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password || password.length < 6) {
      return res.status(400).json({ message: 'Valid token and password (min 6 chars) are required.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Reset token is invalid or has expired.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You can now log in.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPublicRegistrationConfig = async (req, res) => {
  try {
    const settings = await PlatformSettings.findOne();
    res.json({
      platformName: settings?.platformName || 'RUZANN',
      allowStudentRegistration: settings?.allowStudentRegistration ?? true,
      allowTeacherRegistration: false,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPublicHomeData = async (req, res) => {
  try {
    const [programs, courses, batches, settings] = await Promise.all([
      Program.find({ isActive: true }).sort({ order: 1 }),
      Course.find({ status: { $ne: 'archived' } })
        .select('title code description thumbnail level duration program')
        .populate('program', 'name gradeRange')
        .sort({ createdAt: -1 })
        .limit(12),
      Batch.find({ status: { $in: ['active', 'upcoming'] } })
        .select('name code scheduleSummary status program')
        .populate('program', 'name gradeRange')
        .sort({ startDate: 1 }),
      PlatformSettings.findOne(),
    ]);

    res.json({
      programs,
      courses,
      batches,
      contactEmail: settings?.contactEmail || 'hello@ruzann.com',
      contactPhone: settings?.contactPhone || '+91 98765 43210',
      allowStudentRegistration: settings?.allowStudentRegistration ?? true,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const submitPublicContact = async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ message: 'Name, email, and message are required.' });
    }
    await logActivity({
      action: 'PUBLIC_CONTACT_INQUIRY',
      entityType: 'Contact',
      details: `Inquiry from ${name} (${email}): ${subject || 'General'} - ${message.slice(0, 120)}`,
      req,
    });
    res.status(201).json({ message: 'Thank you for reaching out! Our academic team will contact you shortly.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v2 as cloudinary } from 'cloudinary';

const uploadDir = path.resolve(process.cwd(), 'uploads');

// Only create the local uploads directory when NOT running on Vercel
// (Vercel's filesystem is read-only except /tmp)
if (!process.env.VERCEL) {
  try {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
  } catch (_) { }
}

// On Vercel, fall back to /tmp for any disk-based uploads
const diskUploadDir = process.env.VERCEL ? '/tmp' : uploadDir;

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, diskUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

const allowedExtensions = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.zip',
  '.rar',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.mp4',
]);

const studyMaterialExtensions = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const protectedMaterialsDir = process.env.VERCEL
  ? '/tmp/ruzann-materials'
  : path.resolve(process.cwd(), 'uploads', 'protected-materials');

if (!process.env.VERCEL) {
  try {
    if (!fs.existsSync(protectedMaterialsDir)) {
      fs.mkdirSync(protectedMaterialsDir, { recursive: true });
    }
  } catch (_) {}
} else {
  try {
    if (!fs.existsSync(protectedMaterialsDir)) {
      fs.mkdirSync(protectedMaterialsDir, { recursive: true });
    }
  } catch (_) {}
}

export const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(ext)) {
      return cb(new Error(`File type ${ext} is not permitted.`));
    }
    cb(null, true);
  },
});

export const uploadMaterialFile = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!studyMaterialExtensions.has(ext)) {
      return cb(new Error(`Study material file type ${ext} is not allowed. Allowed: PDF, PPT/PPTX, DOC/DOCX, PNG, JPG, JPEG, WEBP.`));
    }
    cb(null, true);
  },
});

export const persistStudyMaterialFile = async (file) => {
  if (!file) return null;

  if (isCloudinaryConfigured()) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'ruzann/protected-materials',
        resource_type: 'auto',
      });
      fs.unlink(file.path, () => {});
      return {
        fileName: file.originalname,
        fileUrl: result.secure_url,
        localFilePath: '',
        fileType: path.extname(file.originalname).replace('.', '').toLowerCase() || 'pdf',
        mimeType: file.mimetype || '',
        fileSize: file.size || 0,
      };
    } catch (err) {
      console.warn('Cloudinary material upload failed, falling back to protected storage:', err.message);
    }
  }

  // Move to non-static protected folder so access requires authenticated RBAC proxy
  try {
    if (!fs.existsSync(protectedMaterialsDir)) {
      fs.mkdirSync(protectedMaterialsDir, { recursive: true });
    }
  } catch (_) {}
  const destPath = path.join(protectedMaterialsDir, path.basename(file.path));
  try {
    fs.renameSync(file.path, destPath);
  } catch (_) {
    fs.copyFileSync(file.path, destPath);
    fs.unlink(file.path, () => {});
  }

  return {
    fileName: file.originalname,
    fileUrl: '', // Filled with secure /api/materials/:id/file after document creation
    localFilePath: destPath,
    fileType: path.extname(file.originalname).replace('.', '').toLowerCase() || 'pdf',
    mimeType: file.mimetype || '',
    fileSize: file.size || 0,
  };
};

export const persistUploadedFile = async (file, folder = 'ruzann') => {
  if (!file) return null;

  if (isCloudinaryConfigured()) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder,
        resource_type: 'auto',
      });
      fs.unlink(file.path, () => { });
      return {
        name: file.originalname,
        url: result.secure_url,
        fileType: path.extname(file.originalname).replace('.', '').toLowerCase() || 'file',
        fileSize: file.size,
      };
    } catch (err) {
      console.warn('Cloudinary upload failed, falling back to local file:', err.message);
    }
  }

  return {
    name: file.originalname,
    url: `/uploads/${file.filename}`,
    fileType: path.extname(file.originalname).replace('.', '').toLowerCase() || 'file',
    fileSize: file.size,
  };
};

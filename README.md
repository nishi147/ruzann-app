# RUZANN — Learning Management System (MERN Stack)

**RUZANN** is a full-stack, installable Progressive Web App (PWA) Learning Management System built with the **MERN** stack (MongoDB, Express.js, React + Vite, Node.js), featuring three completely separate role-based panels:

1. **Student Panel** (`/student/*`)
2. **Teacher Panel** (`/teacher/*`)
3. **Super Admin Panel** (`/admin/*`)

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Framer Motion, React Router DOM, Axios, Recharts, Lucide React, jsPDF, Vite PWA (`vite-plugin-pwa`)
- **Backend:** Node.js, Express.js, MongoDB + Mongoose, JWT (HTTP-only cookies), bcryptjs, Helmet, Multer, Cloudinary (with local `/uploads` fallback), Socket.IO

---

## Project Structure

```
Ruzann Portal/
├── client/                 # React + Vite + Tailwind + PWA frontend
│   ├── public/             # App icons & favicon
│   └── src/
│       ├── api/            # Axios instance
│       ├── components/     # Layouts (Student/Teacher/Admin) & reusable UI
│       ├── context/        # Auth, Theme, Toast, Socket contexts
│       └── pages/          # Auth, Student, Teacher, and Admin pages
├── server/                 # Node.js + Express + MongoDB backend
│   ├── config/             # MongoDB connection
│   ├── controllers/        # Route business logic
│   ├── middleware/         # JWT auth, RBAC authorize, Multer/Cloudinary upload
│   ├── models/             # 17 Mongoose schemas
│   ├── routes/             # REST API endpoints
│   ├── seed/               # Development seed script
│   └── utils/              # Activity logging & Socket.IO helpers
├── .env.example            # Environment variable template
└── package.json            # Root scripts (dev, build, seed)
```

---

## Installation & Setup

1. **Install dependencies** (root, server, and client):
   ```bash
   npm run install:all
   ```

2. **Configure environment variables:**
   Copy `.env.example` values into `server/.env` and `client/.env`:
   - Set `MONGODB_URI` to your MongoDB instance (e.g., `mongodb://127.0.0.1:27017/ruzann_lms` or MongoDB Atlas URI).
   - Set a strong `JWT_SECRET`.
   - Optionally set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` (if omitted, file uploads fall back to local `server/uploads/`).

3. **Seed development data:**
   ```bash
   npm run seed
   ```

4. **Run in development mode:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`

---

## Development Demo Accounts (Dev Only)

> **Note:** These accounts are created by `server/seed/seed.js` for local development only. Never use default demo credentials in production.

| Role | Email | Password |
|---|---|---|
| **Super Admin** | `admin@ruzann.com` | `Password@123` |
| **Teacher** | `teacher@ruzann.com` | `Password@123` |
| **Student** | `student@ruzann.com` | `Password@123` |

---

## REST API Overview

- **Auth:** `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `GET /api/auth/config`
- **Students:** `GET/POST /api/students`, `GET/PUT/DELETE /api/students/:id`, `GET /api/students/me/dashboard`, `PUT /api/students/me/profile`, `GET /api/students/me/courses`, `POST /api/students/me/courses/:courseId/lessons/:lessonId/toggle`
- **Teachers:** `GET/POST /api/teachers`, `PUT /api/teachers/:id`, `GET /api/teachers/me/dashboard`, `GET /api/teachers/me/batches`, `GET /api/teachers/me/performance`
- **Courses & Programs:** `GET/POST /api/courses/programs`, `PUT /api/courses/programs/:id`, `GET/POST /api/courses`, `GET/PUT/DELETE /api/courses/:id`, `POST/DELETE /api/courses/:id/materials`
- **Batches:** `GET/POST /api/batches`, `PUT/DELETE /api/batches/:id`
- **Classes:** `GET/POST /api/classes`, `PUT/DELETE /api/classes/:id`
- **Assignments & Submissions:** `GET/POST /api/assignments`, `PUT/DELETE /api/assignments/:id`, `GET /api/assignments/submissions/list`, `POST /api/assignments/submissions`, `PUT /api/assignments/submissions/:id/evaluate`
- **Attendance:** `GET/POST /api/attendance`, `PUT /api/attendance/:id`
- **Notifications:** `GET/POST /api/notifications`, `PUT /api/notifications/read-all`, `PUT /api/notifications/:id/read`
- **Admin:** `GET /api/admin/overview`, `GET /api/admin/reports`, `GET/POST/PUT /api/admin/payments`, `GET/POST /api/admin/certificates`, `GET/POST/PUT /api/admin/support`, `GET/PUT /api/admin/settings`

# HostelEase – Room Booking & Management Platform

HostelEase is a full-stack web application for managing hostel room allocations, student bookings, payments, laundry services, and hostel administration in real time.

## Main Features

- **Separate Student & Admin Portals**: Role-based authentication and protected routes (`/login` and `/` for students, `/admin/login` and `/admin/dashboard` for administrators).
- **Room Management & Booking**: Single and bulk room creation (2–6 sharing, AC/Non-AC), live sharing-wise availability, real-time bed selection, and booking slot countdowns.
- **Payments, Refunds & PDF Receipts**: Integrated checkout with mess included, optional paid laundry subscription, booking take-back with refund status tracking, and downloadable PDF payment/refund receipts.
- **Laundry Management & QR Verification**: Student laundry request submission, 5-stage admin workflow (`SUBMITTED` → `WASHING` → `WASH COMPLETED` → `READY FOR COLLECTION` → `COLLECTED`), QR code & 6-digit PIN collection verification, and admin wash record/undo/history management.
- **Account Security & Password Recovery**: Mandatory 4-question security setup on first login and security-question-based Forgot Password recovery.
- **Complaints, Announcements & Notifications**: Student complaint tracking, hostel announcements, student profile management, and real-time notifications.

## Technologies Used

- **Frontend**: React, Vite, React Router, Tailwind CSS, Axios, Socket.IO Client, Lucide React, `qrcode`
- **Backend**: Node.js, Express, MongoDB, Mongoose, Socket.IO, JWT, bcrypt, PDFKit, Nodemailer
- **Deployment**: Vercel

## Installation & Setup

### Prerequisites
- Node.js `v18+`
- MongoDB (local instance or MongoDB Atlas)

### 1. Clone and Install Dependencies
```bash
git clone https://github.com/gandhamsriram/hbs-.git
cd hbs-
```

Install backend dependencies:
```bash
cd backend
npm install
```

Install frontend dependencies:
```bash
cd ../frontend
npm install
```

## Environment Variables Required

### Backend (`backend/.env`)
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
ADMIN_ID=hosteleaseadmin
ADMIN_PASSWORD=your_admin_password
ADMIN_EMAIL=admin.hostelease@gmail.com
CLIENT_URL=http://localhost:5173
```

### Frontend (`frontend/.env` — optional for local dev)
```env
VITE_API_URL=http://localhost:5000/api
```

## How to Run Locally

### Run Backend
```bash
cd backend
npm run dev
```
Backend runs on `http://localhost:5000`.

### Run Frontend
```bash
cd frontend
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Deployment Details

Both frontend and backend are deployed separately on **Vercel**:

- **Frontend URL**: https://hostelease-app.vercel.app
- **Backend URL**: https://hostelease-api.vercel.app

### Vercel Configuration
- **Frontend (`hostelease-app`)**: Root Directory set to `frontend`, `VITE_API_URL` set to `https://hostelease-api.vercel.app/api`, SPA rewrites configured in `frontend/vercel.json`.
- **Backend (`hostelease-api`)**: Root Directory set to `backend`, `CLIENT_URL` set to `https://hostelease-app.vercel.app` along with `MONGO_URI`, `JWT_SECRET`, `ADMIN_ID`, `ADMIN_PASSWORD`, and `ADMIN_EMAIL`; serverless routing configured in `backend/vercel.json`.

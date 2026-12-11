# 🏢 HostelEase – Room Booking & Management Platform

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D%2018.0.0-brightgreen.svg)](https://nodejs.org/)
[![Express Version](https://img.shields.io/badge/express-v5.2.1-blue.svg)](https://expressjs.com/)
[![React Version](https://img.shields.io/badge/react-v18.x-cyan.svg)](https://react.dev/)
[![Socket.IO Version](https://img.shields.io/badge/socket.io-v4.8.3-lightgrey.svg)](https://socket.io/)
[![TailwindCSS Version](https://img.shields.io/badge/tailwind-v4.x-blueviolet.svg)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/license-ISC-green.svg)](https://opensource.org/licenses/ISC)

A modern, real-time **HostelEase – Room Booking & Management Platform** built with the **MERN** stack (MongoDB, Express, React, Node.js). HostelEase manages hostel room allocations (2–6 Sharing), real-time bed selection synchronization, automated booking slot countdowns, optional paid laundry subscriptions with QR/PIN collection verification, PDF payment & refund receipts, security-question-based password recovery, hostel complaints & announcements, and an administrative analytics & audit dashboard.

---

## 🗺️ System Design & Architecture

### 1. Architectural Patterns
The application follows a **Client-Server Architecture** utilizing a **RESTful API** for standard operations and **WebSockets (Socket.io)** for real-time synchronization. The backend implements the **MVC (Model-View-Controller)** pattern for decoupling routers, controller handlers, and Mongoose schema models, and is configured for serverless deployment on **Vercel**.

```mermaid
graph TD
    subgraph Client [Frontend React + Vite]
        UI[Tailwind CSS Interface]
        SC[SocketContext / Socket.io Client]
        AC[AuthContext / JWT Storage]
    end

    subgraph Server [Backend Node.js + Express]
        SRV[HTTP Server & Socket.io Engine]
        R_Auth[Auth & Recovery Routes]
        R_Stud[Student Routes]
        R_Adm[Admin Routes]
        MW_Auth[JWT & Role Middleware]
        MW_Log[Admin Action Logger]
        MW_Lim[Rate Limiter]
    end

    subgraph Database [MongoDB]
        M_User[(Users & SecurityQuestions)]
        M_Room[(Rooms)]
        M_Book[(Bookings & BookingSlots)]
        M_Finance[(FinanceLogs)]
        M_Laundry[(LaundryRequests & Subscriptions)]
        M_Support[(Complaints & Announcements)]
        M_Audit[(AdminAuditLogs & SecurityAuditLogs)]
    end

    %% Client to Server communication
    UI -->|REST APIs| MW_Lim
    MW_Lim --> R_Auth & R_Stud & R_Adm
    SC <-->|WebSocket Real-time Updates| SRV
    AC -->|JWT Bearer Token| MW_Auth

    %% Server logic
    R_Auth --> MW_Auth
    R_Stud --> MW_Auth
    R_Adm --> MW_Auth
    R_Adm --> MW_Log

    %% Database operations
    R_Auth --> M_User
    R_Stud --> M_Room & M_Book & M_Laundry & M_Support
    R_Adm --> M_Room & M_Book & M_Finance & M_Laundry & M_Support & M_Audit
```

### 2. Real-Time Synchronization Engine
To keep Student and Admin portals synchronized without manual refreshes, the system uses an event-driven mechanism via **Socket.io**:
- When a student completes checkout payment, `roomBooked` and `financeUpdated` update bed grids and admin analytics immediately.
- When an administrator creates, updates, takes back, or deletes rooms/bookings, `roomsChanged`, `roomUpdated`, `roomDeleted`, and `bookingRevoked` broadcast live updates.
- Laundry workflow transitions, wash deductions/reversals, announcements, and notifications emit `laundryUpdated`, `announcementsChanged`, `notificationCreated`, and `adminNotificationCreated`.

### 3. Database Schema Relationships
- **User (Student/Admin)**: Stores roll/admin ID, standardized lowercase student email (`<rollnumber>.hostelease@gmail.com`), bcrypt password hash, `tokenVersion`, profile fields, and `securityQuestionsConfigured` status.
- **SecurityQuestion & PasswordResetToken**: Stores bcrypt-hashed normalized answers for the four security questions, failed-attempt lockout metadata, and single-use 15-minute SHA-256 hashed reset tokens.
- **Room**: Contains room properties (`roomNumber`, `block`, `gender`, `type`, `sharing` 2–6, `price`), soft-delete flags, and a nested subdocument array of **Beds**.
- **Booking & BookingSlot**: Tracks allocations linking students to rooms/beds, included mess service, optional laundry selection, cancellation/refund metadata, and global booking window schedules.
- **FinanceLog**: Stores payment transactions, soft-delete flags, and refund lifecycle statuses (`REFUND INITIATED`, `REFUND PROCESSING`, `REFUND CREDITED`, `REFUND FAILED`).
- **LaundrySettings, LaundrySubscription & LaundryRequest**: Manages subscription pricing/washes, atomic wash logs (supporting both `WASH RECORDED` and `WASH REVERSED` audit history), and 5-stage laundry requests with SHA-256 hashed QR tokens and 6-digit collection PINs.
- **Complaint, Announcement & Notification**: Manages student maintenance/service complaints, hostel announcements, and student/admin notifications.
- **AdminAuditLog & SecurityAuditLog**: Records administrative mutations and security/recovery events.

### 4. Security Framework
- **Stateless JWT Authentication & Session Invalidation**: Tokens include `tokenVersion` verified against MongoDB in `verifyToken`; password resets increment `tokenVersion` to invalidate prior sessions.
- **Role-Based Access Control (RBAC)**: Strict `requireStudent` and `requireAdmin` middleware separation across `/login` and `/admin/login`.
- **Security Questions & Rate Limiting**: Mandatory 4-question setup on first login, bcrypt-hashed normalized answers, `express-rate-limit` protection, and 15-minute account recovery lockout after 5 failed attempts.
- **HTTP Hardening**: `helmet` secures HTTP headers and `app.set('trust proxy', 1)` supports reverse-proxy rate limiting on Vercel.

---

## 🔄 Core Workflows

### 🎓 Student Booking & Payment Workflow
```mermaid
sequenceDiagram
    autonumber
    actor Student as Student Client
    participant API as Express API Server
    participant DB as MongoDB Database
    participant WS as Socket.io Server
    actor Admin as Admin Client

    Note over Student, Admin: Booking Slot is Active
    Student->>API: GET /api/student/rooms/availability & /rooms/available
    API->>DB: Query available rooms (2-6 sharing) & live rates
    DB-->>API: Return Room details & Bed statuses
    API-->>Student: Available Room list

    Student->>API: POST /api/student/bookings/select (roomId, bedNumber)
    API->>DB: Verify no active confirmed booking & bed is Available
    API-->>Student: Verification successful ("Proceed to Checkout")

    Student->>API: POST /api/student/bookings/pay (roomId, bedNumber, includeLaundry)
    API->>DB: Atomic Bed Update + Booking + FinanceLog + Optional LaundrySubscription
    DB-->>API: Transactions complete
    API->>WS: Emit 'roomBooked' & 'financeUpdated'
    WS-->>Student: Live bed & booking sync
    WS-->>Admin: Live dashboard & finance sync
    API-->>Student: JSON Payment & Receipt Response
```

### 🧺 Laundry Workflow & QR Collection Verification
```mermaid
stateDiagram-v2
    [*] --> SUBMITTED : Student submits request (active paid subscription)
    SUBMITTED --> WASHING : Admin clicks "Start Washing"
    WASHING --> WASH_COMPLETED : Admin clicks "Mark Wash Completed" (atomic -1 wash)
    WASH_COMPLETED --> READY_FOR_COLLECTION : Admin generates QR token & 6-digit PIN
    READY_FOR_COLLECTION --> COLLECTED : Admin verifies QR/PIN & confirms collection
```

### 🛡️ Admin Configuration & Auditing Workflow
```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin Client
    participant MW as adminActionLogger (Middleware)
    participant API as Express Controller
    participant DB as MongoDB Database

    Admin->>MW: PUT /api/admin/rooms/:id (or Take Back / Refund / Wash)
    Note over MW: Capture previous state
    MW->>API: Next()
    API->>DB: Update MongoDB atomically
    DB-->>API: Updated document
    API-->>Admin: JSON Response
    API->>DB: Create AdminAuditLog (adminId, action, previousState, targetRecord)
    DB-->>API: Audit saved successfully
```

### 🛏️ Bed State Transition Diagram
```mermaid
stateDiagram-v2
    [*] --> Available : Room Created (Single or Bulk)
    Available --> Booked : Student completes payment
    Available --> Booked : Admin manual override allotment
    Booked --> Available : Admin Take Back / Revoke booking
    Available --> [*] : Soft/Hard Deleted by Admin
```

---

## 📁 Repository Directory Structure

```text
HBS-main/
├── backend/
│   ├── controllers/
│   │   ├── admin.js           # Room CRUD/bulk, take-back, bookings, finance & refunds
│   │   ├── adminExtra.js      # Student management, analytics, PDF/CSV reports, admin notifications
│   │   ├── auth.js            # Student/Admin login, JWT issuance, student email standardization
│   │   ├── laundry.js         # Subscription config, requests, atomic wash record/undo, QR verify
│   │   ├── security.js        # Security questions setup/update & Forgot Password recovery
│   │   ├── student.js         # Profile, room availability, booking, payment, PDF receipts
│   │   └── support.js         # Student complaints & hostel announcements
│   ├── middleware/
│   │   ├── adminLog.js        # Captures previous state & writes AdminAuditLog
│   │   └── auth.js            # verifyToken (with tokenVersion check), requireAdmin, requireStudent
│   ├── models/                # Mongoose Schemas (User, Room, Booking, BookingSlot, FinanceLog,
│   │                          # LaundrySettings, LaundrySubscription, LaundryRequest, Complaint,
│   │                          # Announcement, Notification, SecurityQuestion, PasswordResetToken,
│   │                          # AdminAuditLog, SecurityAuditLog)
│   ├── routes/
│   │   ├── auth.js            # /api/auth/*
│   │   ├── student.js         # /api/student/*
│   │   └── admin.js           # /api/admin/*
│   ├── utils/mailer.js        # Nodemailer helper for transactional notifications
│   ├── server.js              # Express + Socket.io entry (Vercel serverless compatible)
│   ├── vercel.json            # Vercel backend routing config
│   └── package.json           # Backend manifest
│
├── frontend/
│   ├── src/
│   │   ├── components/        # Navbar (Profile popup, Account Security, Notifications bell)
│   │   ├── context/           # AuthContext, SocketContext
│   │   ├── pages/
│   │   │   ├── Login.jsx, AdminLogin.jsx, ForgotPassword.jsx, SecurityQuestionsSetup.jsx
│   │   │   ├── Home.jsx, Rooms.jsx, Checkout.jsx, Payment.jsx, MyBookings.jsx
│   │   │   ├── LaundryServices.jsx, Support.jsx
│   │   │   └── admin/         # Dashboard, RoomsManager, AdminBookings, StudentsManager,
│   │   │                      # LaundryManager, FinanceLogs, ComplaintsManager,
│   │   │                      # AnnouncementsManager, Allotment, AuditLogs
│   │   ├── services/api.js    # Axios instance (uses VITE_API_URL or localhost)
│   │   ├── utils/             # pricing.js (INR formatting), receipt.js (PDF downloads)
│   │   ├── App.jsx            # Role-based ProtectedRoute & Security Questions gate
│   │   └── main.jsx
│   ├── vercel.json            # SPA rewrite rules for Vercel
│   └── package.json           # Frontend manifest
└── README.md                  # System Design & Guide documentation
```

---

## 🛠️ Setup and Installation

### 📋 Prerequisites
- **Node.js**: `v18.0.0` or higher
- **MongoDB**: Local MongoDB instance or MongoDB Atlas connection string

---

### 1️⃣ Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd HBS-main/backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env` in `HBS-main/backend/`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/hbs
   JWT_SECRET=your_jwt_secret
   ADMIN_ID=hosteleaseadmin
   ADMIN_PASSWORD=your_admin_password
   ADMIN_EMAIL=admin.hostelease@gmail.com
   CLIENT_URL=http://localhost:5173
   ```
4. Start the server:
   - **Development**: `npm run dev`
   - **Production**: `npm run start`

---

### 2️⃣ Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd HBS-main/frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Accessible at **`http://localhost:5173`**.

---

## 🔑 Default Credentials & Student Email Format

- **Student ID Format**: `AP` followed by 11 digits (`^AP\d{11}$`, e.g., `AP23110010083`), password minimum 8 characters.
- **Standardized Student Email**: `<rollnumber>.hostelease@gmail.com` (lowercase, e.g., `ap23110010083.hostelease@gmail.com`).
- **Admin Portal Login**: `/admin/login` using the configured `ADMIN_ID` (`hosteleaseadmin`) and `ADMIN_PASSWORD`.
- **Official Support Email**: `admin.hostelease@gmail.com`

---

## 🌐 API Route Blueprint

### 🔐 Authentication & Recovery (`/api/auth`)
* `POST /login` - Student login (`^AP\d{11}$`, min 8-char password), returns JWT & security question status.
* `POST /admin/login` - Separate Admin login.
* `POST /register` - Registers a new student account.
* `POST /forgot-password/questions` - Returns the 4 security questions (rate-limited).
* `POST /forgot-password/verify` - Verifies any 1 selected security question answer (with lockout protection).
* `POST /forgot-password/reset` - Resets password using single-use token & invalidates old sessions.

### 🎓 Student Endpoints (`/api/student`)
* `GET /profile` & `PUT /profile` - Fetch and update student profile details.
* `GET /security-questions/status` & `POST /security-questions/setup` - Configure or update all 4 security questions.
* `GET /rooms/availability` & `GET /rooms/available` - Sharing-wise summary (2–6 sharing) and filtered rooms.
* `POST /bookings/select` & `POST /bookings/pay` - Bed selection and payment (with optional laundry subscription).
* `GET /bookings/my`, `GET /bookings/:bookingId/receipt`, `GET /bookings/:bookingId/refund-receipt` - Bookings and PDF receipts.
* `GET /laundry/config`, `GET /laundry/summary`, `POST /laundry/requests` - Laundry subscription summary, QR/PIN tracking, and wash requests.
* `GET /complaints`, `POST /complaints`, `GET /announcements` - Complaints and hostel announcements.
* `GET /notifications` & `PUT /notifications/read` - In-app notifications.

### 🛡️ Admin Endpoints (`/api/admin`)
* `GET /slot` & `PUT /slot` - Booking window controls.
* `POST /rooms`, `POST /rooms/bulk`, `GET /rooms`, `PUT /rooms/:id`, `POST /rooms/:id/take-back`, `DELETE /rooms/:id` - Room management & bulk creation.
* `GET /bookings`, `PUT /bookings/:id/override`, `DELETE /bookings/:id/revoke`, `DELETE /bookings/:id` - Booking management & take-back refunds.
* `GET /finance-logs`, `PUT /finance-logs/:id/refund-status`, `DELETE /finance-logs/:id` - Finance & refund status management.
* `GET /laundry/settings`, `PUT /laundry/settings`, `GET /laundry/subscribers` - Laundry plan settings & subscriber list.
* `POST /laundry/subscriptions/:id/record-wash`, `POST /laundry/subscriptions/:id/undo-wash`, `GET /laundry/subscriptions/:id/history` - Atomic wash recording, reversal with reason, and audit history.
* `GET /laundry/requests`, `PUT /laundry/requests/:id/status`, `POST /laundry/verify-collection` - 5-stage laundry workflow & QR/PIN collection verification.
* `GET /students`, `GET /students/:id`, `PUT /students/:id/status` - Student directory & status management.
* `GET /complaints`, `PUT /complaints/:id`, `GET/POST/PUT/DELETE /announcements` - Complaints & announcements.
* `GET /analytics`, `GET /reports/:type`, `GET /audit-log`, `GET /notifications`, `PUT /notifications/read` - Analytics, PDF/CSV exports, audit logs, and notifications.

---

## ⚡ Useful Scripts

### Backend (`/backend`)
* `npm run dev` - Starts development server with nodemon.
* `npm run start` - Starts Node.js server.
* `node seed.js` - Manual database seeding script.

### Frontend (`/frontend`)
* `npm run dev` - Starts Vite dev server.
* `npm run build` - Compiles production static assets to `/dist`.

---

## 🚀 Live Vercel Deployments

* **Frontend (Student & Admin Portals):** https://hostelease-app.vercel.app
* **Backend API:** https://hostelease-api.vercel.app

### Environment Connections
- **Frontend (`VITE_API_URL`)**: `https://hostelease-api.vercel.app/api`
- **Backend (`CLIENT_URL`)**: `https://hostelease-app.vercel.app`
- **Backend (`MONGO_URI`, `JWT_SECRET`, `ADMIN_ID`, `ADMIN_PASSWORD`, `ADMIN_EMAIL`)**: Configured in Vercel Production Environment Variables.

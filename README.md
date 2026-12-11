# 🏢 Hostel Booking System (HBS)

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D%2018.0.0-brightgreen.svg)](https://nodejs.org/)
[![Express Version](https://img.shields.io/badge/express-v5.2.1-blue.svg)](https://expressjs.com/)
[![React Version](https://img.shields.io/badge/react-v18.x-cyan.svg)](https://react.dev/)
[![Socket.IO Version](https://img.shields.io/badge/socket.io-v4.8.3-lightgrey.svg)](https://socket.io/)
[![TailwindCSS Version](https://img.shields.io/badge/tailwind-v3.x-blueviolet.svg)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/license-ISC-green.svg)](https://opensource.org/licenses/ISC)

A modern, real-time **Hostel Booking System (HBS)** built with the **MERN** stack (MongoDB, Express, React, Node.js). HBS is designed to manage hostel room allocations with real-time bed selection synchronization, automated booking slot countdowns, secure payments, and a powerful administrative audit dashboard.

---

## 🗺️ System Design & Architecture

### 1. Architectural Patterns
The application follows a **Client-Server Architecture** utilizing a **RESTful API** for standard operations and **WebSockets (Socket.io)** for real-time synchronization. The backend implements the **MVC (Model-View-Controller)** pattern for decoupling routers, controller handlers, and Mongoose schema models.

```mermaid
graph TD
    subgraph Client [Frontend React + Vite]
        UI[Tailwind CSS Interface]
        SC[SocketContext / Socket.io Client]
        AC[AuthContext / JWT Storage]
    end

    subgraph Server [Backend Node.js + Express]
        SRV[HTTP Server & Socket.io Engine]
        R_Auth[Auth Routes]
        R_Stud[Student Routes]
        R_Adm[Admin Routes]
        MW_Auth[JWT Middleware]
        MW_Log[Admin Action Logger]
        MW_Lim[Rate Limiter]
    end

    subgraph Database [MongoDB]
        M_User[(Users)]
        M_Room[(Rooms)]
        M_Book[(Bookings)]
        M_Finance[(Finance Logs)]
        M_Audit[(Audit Logs)]
        M_Slot[(Booking Slots)]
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
    R_Stud --> M_Room & M_Book
    R_Adm --> M_Room & M_Book & M_Finance & M_Audit & M_Slot
```

### 2. Real-Time Synchronization Engine
To prevent double bookings, the system uses an event-driven mechanism.
- When a student completes a checkout payment, the backend updates the bed status and emits a `roomBooked` event through **Socket.io**.
- All online student browsers receive the socket message and immediately gray out the selected bed in their room grids without refreshing.
- If an administrator revokes a booking, a `bookingRevoked` event is broadcast, updating client views to show the bed as `Available`.

### 3. Database Schema Relationships
- **User (Student/Admin)**: Stores credentials, assigned blocks, and dietary preferences.
- **Room**: Contains room properties (roomNumber, block, type, capacity) and a nested subdocument array of **Beds** with status and assigned student references.
- **Booking**: Tracks successful allocations linking a student to a room and bed number.
- **FinanceLog**: Holds record transactions mapping booking details to monetary payments.
- **AdminAuditLog**: Keeps records of all mutations made by administrators for transparency.

### 4. Security Framework
- **Stateless JWT Authentication**: Tokens are issued on login and parsed via middleware (`verifyToken`) on subsequent requests.
- **Role-Based Access Control (RBAC)**: Middleware handles route authorization: `requireStudent` and `requireAdmin` verify user role claims.
- **Rate Limiting**: Configured using `express-rate-limit` to restrict API paths to 100 requests per 15-minute window per IP.
- **HTTP Hardening**: `helmet` is active to secure request headers (X-Frame-Options, Content-Security-Policy, etc.).

---

## 🔄 Core Workflows

### 🎓 Student Booking & Payment Workflow
The sequence diagram below describes the interaction when a student browses, selects, and books a room:

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student Client
    participant API as Express API Server
    participant DB as MongoDB Database
    participant WS as Socket.io Server
    actor Admin as Admin Client

    Note over Student, Admin: Booking Slot is Active
    Student->>API: GET /api/student/rooms/available (filters)
    API->>DB: Query rooms by assignedBlock & filters
    DB-->>API: Return Room details & Bed statuses
    API-->>Student: Available Room list

    Student->>API: POST /api/student/bookings/select (roomId, bedNumber)
    API->>DB: Check if confirmed booking exists & bed is free
    DB-->>API: Confirmed / Free check status
    API-->>Student: Verification successful ("Proceed to payment")

    Student->>API: POST /api/student/bookings/pay (roomId, bedNumber)
    API->>DB: Read Room state
    DB-->>API: Room document
    Note over API: Verify bed status is still 'Available'
    API->>DB: Update Room (Bed = 'Booked') & Create Booking & FinanceLog
    DB-->>API: Transactions complete
    API->>WS: Emit 'roomBooked' event (roomId, bedNumber)
    WS-->>Student: Socket message (sync state)
    WS-->>Admin: Socket message (sync dashboard)
    API-->>Student: JSON Payment Successful Response
```

### 🛡️ Admin Configuration & Auditing Workflow
Admins configure rooms and control slots. Each change is parsed, logged, and registered in the audit logs:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin Client
    participant MW as adminActionLogger (Middleware)
    participant API as Express Controller
    participant DB as MongoDB Database

    Admin->>MW: PUT /api/admin/rooms/:id (update details)
    Note over MW: Capture original room state
    MW->>API: Next()
    API->>DB: Update Room state in MongoDB
    DB-->>API: Updated Room document
    API-->>Admin: JSON Response ("Room updated")
    API->>DB: Create AdminAuditLog (adminId, action, previousState, targetId)
    DB-->>API: Audit saved successfully
```

### 🛏️ Bed State Transition Diagram
Each room capacity consists of individual beds. Their lifecycle transitions as follows:

```mermaid
stateDiagram-v2
    [*] --> Available : Database Seeding
    Available --> Booked : Student completes payment
    Available --> Booked : Admin manual override allotment
    Booked --> Available : Admin revokes booking
    Booked --> [*] : Room deleted by Admin
```

---

## 📁 Repository Directory Structure

```text
HBS/
├── backend/
│   ├── models/            # Mongoose Schema Definitions
│   │   ├── User.js        # Auth accounts, profile settings, block assign
│   │   ├── Room.js        # Blocks, beds, AC status, capacity details
│   │   ├── Booking.js     # Links student allocations to rooms
│   │   ├── FinanceLog.js  # Payment registers & statuses
│   │   ├── BookingSlot.js # Global active countdown slot schedules
│   │   └── AdminAuditLog.js# Log registry of all administrative edits
│   │
│   ├── middleware/        # Express request filters
│   │   ├── auth.js        # JWT parsing & verification (verifyToken, requireAdmin)
│   │   └── adminLog.js    # Intercepts body states to record admin audit logs
│   │
│   ├── routes/            # Route routing entry endpoints
│   │   ├── auth.js        # Authenticate endpoints (login, check session)
│   │   ├── student.js     # Student booking, payment, and room browsing
│   │   └── admin.js       # Admin panel actions (CRUD, slots, logs, revoke)
│   │
│   ├── controllers/       # Route operations implementation
│   │   ├── auth.js        # Password encryption, token issuance
│   │   ├── student.js     # Room filtering, selects, payment handling
│   │   └── admin.js       # Inventory editing, manual allotting, log fetching
│   │
│   ├── server.js          # Entry. Connects MongoDB & spins up HTTP / Socket.io server
│   ├── seed.js            # CLI Database seeding routine script
│   └── package.json       # Backend dependency manifest
│
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable structural widgets (Navbar, BedGrid, Timer)
│   │   ├── context/       # State contexts (AuthContext, SocketContext)
│   │   ├── services/      # Axios HTTP configuration instances
│   │   ├── pages/         # Views
│   │   │   ├── Home.jsx   # Profile details & countdown timer
│   │   │   ├── Rooms.jsx  # Interactive filtering and grid allocation
│   │   │   ├── Checkout.jsx# Confirm booking billing review
│   │   │   ├── Payment.jsx# Simulated payment processor
│   │   │   └── admin/     # Dashboards, Finance logs, Audit details, Room CRUD
│   │   ├── App.jsx        # Route definitions & guards
│   │   └── main.jsx       # Mounts application
│   ├── tailwind.config.js # Tailwind CSS configuration
│   └── package.json       # Frontend package configuration
└── README.md              # System Design & Guide documentation
```

---

## 🛠️ Setup and Installation

### 📋 Prerequisites
- **Node.js**: `v18.0.0` or higher
- **MongoDB**: A running local instance or MongoDB Atlas cluster connection string.

---

### 1️⃣ Backend Setup

1. Open your terminal and navigate to the backend directory:
   ```bash
   cd HBS-main/backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure your Environment Variables. Create a `.env` file in the `backend/` folder:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/hbs
   JWT_SECRET=supersecret123
   CLIENT_URL=http://localhost:5173
   ```
   > [!NOTE]
   > Use `mongodb://127.0.0.1:27017/hbs` instead of `localhost` to avoid slow connection delays caused by local IPv6 address resolution.

4. Start the server:
   - **Development (With nodemon auto-restart)**:
     ```bash
     npm run dev
     ```
   - **Production**:
     ```bash
     npm run start
     ```

   Once started, you will see output confirming:
   ```text
   Server running on port 5000
   MongoDB connected
   Auto-seeded student AP23110010083!
   Auto-seeded admin!
   ```

---

### 2️⃣ Frontend Setup

1. Open a new terminal tab and navigate to the frontend directory:
   ```bash
   cd HBS-main/frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Spin up the Vite development server:
   ```bash
   npm run dev
   ```

   The application will be accessible at:
   👉 **`http://localhost:5173`**

---

## 🔑 Default Credentials

Upon connecting to MongoDB, the backend automatically seeds two user accounts for testing convenience:

| Role | Username / ID | Password | Email | Assigned Block |
| :--- | :--- | :--- | :--- | :--- |
| **Student** | `AP23110010083` | `Amarulu` | `ap23110010083@srm.edu` | Block B |
| **Admin** | `admin` | `admin` | `admin@hbs.local` | - |

---

## 🌐 API Route Blueprint

### 🔐 Authentication (`/api/auth`)
* `POST /login` - User login. Generates and returns a JWT token.
* `POST /register` - Registers a new user account.
* `GET /me` - Fetches the authenticated user profile details.

### 🎓 Student Endpoints (`/api/student`)
* `GET /rooms/available` - Fetches available rooms filtered by search params.
* `POST /bookings/select` - Validates availability for room selection.
* `POST /bookings/pay` - Charges student fees and confirms bed booking.
* `GET /bookings/my` - Returns the logged-in student's current allocations.

### 🛡️ Admin Endpoints (`/api/admin`)
* `GET /slot` - Retrieves the active booking slot schedules.
* `PUT /slot` - Modifies slot schedules and countdown durations.
* `GET /rooms` - Lists all rooms.
* `POST /rooms` - Creates a new room.
* `PUT /rooms/:id` - Updates specific room metadata.
* `DELETE /rooms/:id` - Deletes a room.
* `GET /bookings` - Lists all confirmed student bookings.
* `DELETE /bookings/:id/revoke` - Revokes a booking and frees the assigned bed.
* `PUT /bookings/:id/override` - Allocates a room bed overriding constraints.
* `GET /finance-logs` - Retrieves transaction receipt logs.
* `GET /audit-log` - Fetches admin audit events histories.

---

## ⚡ Useful Scripts

### Backend (`/backend`)
* `npm run dev` - Starts development server with nodemon tracking file changes.
* `npm run start` - Starts production Node.js process.
* `node seed.js` - Manual command to reset/seed default admin and student users in MongoDB.

### Frontend (`/frontend`)
* `npm run dev` - Starts Vite dev server.
* `npm run build` - Compiles production static assets to `/dist`.

---

## 🚀 Live Vercel Deployments

* **Frontend (Student & Admin Portals):** https://frontend-five-virid-39.vercel.app
* **Backend API:** https://backend-pi-three-13.vercel.app

### Environment Connections
- **Frontend (`VITE_API_URL`)**: `https://backend-pi-three-13.vercel.app/api`
- **Backend (`CLIENT_URL`)**: `https://frontend-five-virid-39.vercel.app`
- **Backend (`MONGO_URI`, `JWT_SECRET`, `ADMIN_ID`, `ADMIN_PASSWORD`, `ADMIN_EMAIL`)**: Configured in Vercel Production Environment Variables.

> Note: If Vercel Deployment Protection (`Vercel Authentication`) is enabled on your Vercel project settings, disable it in **Vercel Dashboard → Project → Settings → Deployment Protection** so public students can access the frontend and API without signing into Vercel.

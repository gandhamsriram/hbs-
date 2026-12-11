require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const allowedOrigins = [
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map((s) => s.trim()) : []),
  'http://localhost:5173',
  'http://localhost:5174'
];
const io = socketIo(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true
  }
});

// Security Middleware
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
app.use(express.json());

// Attach io to req
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000 // limit each IP to 1000 requests per windowMs
});
app.use('/api', limiter);

// DB Connection (cached for Vercel serverless + eager for local dev)
let dbPromise = null;
const ensureDbConnected = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (dbPromise) return dbPromise;
  dbPromise = mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
      console.log('MongoDB connected');
      try {
        const User = require('./models/User');
        const bcrypt = require('bcrypt');
        const s = await User.findOne({userId: 'AP23110010083'});
        if (!s) {
          await User.create({userId: 'AP23110010083', name: 'Student', email: 'ap23110010083.hostelease@gmail.com', password: await bcrypt.hash('Hostel@123', 10), role: 'student', assignedBlock: 'Block B', dietaryPreference: 'Vegan'});
          console.log("Auto-seeded student AP23110010083!");
        }
        // Migrate legacy @srm.edu placeholder student emails to rollnumber.hostelease@gmail.com
        const legacyStudents = await User.find({
          role: 'student',
          $or: [{ email: /@srm\.edu$/i }, { email: { $exists: false } }, { email: '' }]
        });
        for (const st of legacyStudents) {
          if (!st.userId) continue;
          const targetEmail = `${st.userId.trim().toLowerCase()}.hostelease@gmail.com`;
          const conflict = await User.findOne({ email: targetEmail, _id: { $ne: st._id } }).lean();
          if (!conflict) {
            st.email = targetEmail;
            await st.save();
          }
        }
        // Invalidate legacy security questions (father_name / mother_name / school_name) so students set the 4 new ones
        const SecurityQuestion = require('./models/SecurityQuestion');
        const { hasValidNewQuestions } = require('./controllers/security');
        const allSqDocs = await SecurityQuestion.find().lean();
        for (const sq of allSqDocs) {
          if (!hasValidNewQuestions(sq)) {
            await SecurityQuestion.deleteOne({ _id: sq._id });
            await User.findByIdAndUpdate(sq.studentId, { $set: { securityQuestionsConfigured: false } });
          }
        }
        const adminId = process.env.ADMIN_ID || 'hosteleaseadmin';
        const adminEmail = process.env.ADMIN_EMAIL || 'admin.hostelease@gmail.com';
        const adminPassword = process.env.ADMIN_PASSWORD;
        if (adminPassword) {
          const existingAdmin = await User.findOne({ userId: adminId, role: 'admin' });
          if (!existingAdmin) {
            const legacyAdmin = await User.findOne({ role: 'admin' });
            const hashedAdminPassword = await bcrypt.hash(adminPassword, 10);
            if (legacyAdmin) {
              legacyAdmin.userId = adminId;
              legacyAdmin.email = adminEmail;
              legacyAdmin.password = hashedAdminPassword;
              await legacyAdmin.save();
              console.log(`Updated admin account to ${adminId}!`);
            } else {
              await User.create({
                userId: adminId,
                name: 'System Admin',
                email: adminEmail,
                password: hashedAdminPassword,
                role: 'admin'
              });
              console.log(`Auto-seeded admin ${adminId}!`);
            }
          } else if (existingAdmin.email !== adminEmail) {
            existingAdmin.email = adminEmail;
            await existingAdmin.save();
          }
        }
      } catch(e) { console.error("Seed error", e); }
    })
    .catch(err => {
      dbPromise = null;
      console.error('MongoDB connection error:', err);
      throw err;
    });
  return dbPromise;
};

if (!process.env.VERCEL) {
  ensureDbConnected().catch(() => {});
}

app.use('/api', async (req, res, next) => {
  try {
    await ensureDbConnected();
    next();
  } catch (err) {
    res.status(500).json({ message: 'Database connection failed' });
  }
});

// Route placeholders
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/admin', require('./routes/admin'));

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'HostelEase Backend API', health: '/health' });
});

app.get('/health', (req, res) => res.send('Server is healthy'));

const PORT = process.env.PORT || 5000;
if (!process.env.VERCEL) {
  server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: [process.env.CLIENT_URL || 'http://localhost:5173', 'http://localhost:5174'],
    credentials: true
  }
});

// Security Middleware
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: [process.env.CLIENT_URL || 'http://localhost:5173', 'http://localhost:5174'],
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
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api', limiter);

// DB Connection
mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected');
    try {
      const User = require('./models/User');
      const bcrypt = require('bcrypt');
      const s = await User.findOne({userId: 'AP23110010083'});
      if (!s) {
        await User.create({userId: 'AP23110010083', name: 'Student', email: 'ap2311@srm.edu', password: await bcrypt.hash('Amarulu', 10), role: 'student', assignedBlock: 'Block B', dietaryPreference: 'Vegan'});
        console.log("Auto-seeded student AP23110010083!");
      }
      const a = await User.findOne({userId: 'admin'});
      if (!a) {
        await User.create({userId: 'admin', name: 'Admin', email: 'admin@hbs.local', password: await bcrypt.hash('admin', 10), role: 'admin'});
        console.log("Auto-seeded admin!");
      }
    } catch(e) { console.error("Seed error", e); }
  })
  .catch(err => console.error('MongoDB connection error:', err));

// Route placeholders
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/admin', require('./routes/admin'));

app.get('/health', (req, res) => res.send('Server is healthy'));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));

const User = require('../models/User');
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const FinanceLog = require('../models/FinanceLog');
const LaundrySubscription = require('../models/LaundrySubscription');
const LaundryRequest = require('../models/LaundryRequest');
const Notification = require('../models/Notification');
const PDFDocument = require('pdfkit');
const fs = require('fs');

exports.getStudents = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = { role: 'student' };
    if (search && String(search).trim()) {
      const q = String(search).trim();
      filter.$or = [
        { userId: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ];
    }

    const students = await User.find(filter).select('-password').sort({ createdAt: -1 }).lean();
    const studentIds = students.map((s) => s._id);

    const [bookings, subs] = await Promise.all([
      Booking.find({ studentId: { $in: studentIds } }).populate('roomId', 'roomNumber block').lean(),
      LaundrySubscription.find({ studentId: { $in: studentIds } }).lean()
    ]);

    const activeBookingMap = new Map();
    const bookingCountMap = new Map();
    bookings.forEach((b) => {
      const key = String(b.studentId);
      bookingCountMap.set(key, (bookingCountMap.get(key) || 0) + 1);
      if (b.status === 'Confirmed') activeBookingMap.set(key, b);
    });

    const subMap = new Map(subs.map((s) => [String(s.studentId), s]));

    const enriched = students.map((st) => {
      const key = String(st._id);
      const activeBooking = activeBookingMap.get(key);
      const sub = subMap.get(key);
      return {
        ...st,
        isActive: st.isActive !== false,
        bookingCount: bookingCountMap.get(key) || 0,
        activeRoom: activeBooking?.roomId
          ? `Block ${activeBooking.roomId.block} - ${activeBooking.roomId.roomNumber} (Bed ${activeBooking.bedNumber})`
          : null,
        laundryStatus: sub ? sub.status : 'Not Selected',
        remainingWashes: sub ? sub.remainingWashes : null
      };
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentDetails = async (req, res) => {
  try {
    const student = await User.findOne({ _id: req.params.id, role: 'student' }).select('-password').lean();
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const [bookings, payments, subscriptions] = await Promise.all([
      Booking.find({ studentId: student._id }).populate('roomId').sort({ createdAt: -1 }).lean(),
      FinanceLog.find({ studentId: student._id }).populate('roomId', 'roomNumber block').sort({ createdAt: -1 }).lean(),
      LaundrySubscription.find({ studentId: student._id }).sort({ createdAt: -1 }).lean()
    ]);

    res.json({ student, bookings, payments, subscriptions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleStudentStatus = async (req, res) => {
  try {
    const student = await User.findOne({ _id: req.params.id, role: 'student' }).select('-password');
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    req.previousState = { isActive: student.isActive };
    student.isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : student.isActive === false;
    await student.save();
    if (req.io) {
      req.io.emit('studentsChanged', { studentId: student._id });
    }

    res.json({
      message: `Student ${student.userId} ${student.isActive ? 'activated' : 'deactivated'}.`,
      student
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAnalytics = async (req, res) => {
  try {
    const [totalStudents, rooms, bookings, financeLogs, subscriptions, laundryRequests] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      Room.find({ isDeleted: { $ne: true } }).lean(),
      Booking.find().lean(),
      FinanceLog.find({ isDeleted: { $ne: true } }).lean(),
      LaundrySubscription.find().lean(),
      LaundryRequest.find()
        .select('-collectionTokenHash -collectionTokenRaw -collectionPin -collectionPinHash')
        .sort({ createdAt: -1 })
        .lean()
    ]);

    let availableRooms = 0;
    let occupiedRooms = 0;
    let bookedBeds = 0;
    const sharingMap = { 2: { totalBeds: 0, bookedBeds: 0, rooms: 0 }, 3: { totalBeds: 0, bookedBeds: 0, rooms: 0 }, 4: { totalBeds: 0, bookedBeds: 0, rooms: 0 }, 5: { totalBeds: 0, bookedBeds: 0, rooms: 0 }, 6: { totalBeds: 0, bookedBeds: 0, rooms: 0 } };

    rooms.forEach((r) => {
      const avail = r.beds.some((b) => b.status === 'Available');
      const booked = r.beds.filter((b) => b.status === 'Booked').length;
      if (avail) availableRooms++;
      if (booked > 0) occupiedRooms++;
      bookedBeds += booked;

      if (sharingMap[r.sharing]) {
        sharingMap[r.sharing].rooms += 1;
        sharingMap[r.sharing].totalBeds += r.beds.length;
        sharingMap[r.sharing].bookedBeds += booked;
      }
    });

    const successfulPayments = financeLogs.filter((f) => f.status === 'Success');
    const pendingRefunds = financeLogs.filter((f) => f.refundStatus === 'REFUND INITIATED' || f.refundStatus === 'REFUND PROCESSING').length;

    const monthlyMap = new Map();
    successfulPayments.forEach((f) => {
      const d = new Date(f.createdAt);
      const label = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(label, (monthlyMap.get(label) || 0) + (Number(f.amount) || 0));
    });
    const monthlyRevenue = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, revenue]) => ({ month, revenue }));

    const activeLaundrySubscribers = subscriptions.filter((s) => s.status === 'Active' && new Date(s.expiresAt) >= new Date()).length;
    const laundryRevenue = subscriptions.reduce((sum, s) => sum + (Number(s.pricePaid) || 0), 0);

    const activeBookings = bookings.filter((b) => b.status === 'Confirmed' && !b.isDeleted).length;
    const cancelledBookings = bookings.filter((b) => b.status === 'Cancelled').length;

    res.json({
      totalStudents,
      totalRooms: rooms.length,
      availableRooms,
      occupiedRooms,
      bookedBeds,
      totalBookings: bookings.length,
      activeBookings,
      cancelledBookings,
      confirmedBookings: activeBookings,
      successfulPaymentsCount: successfulPayments.length,
      totalRevenue: successfulPayments.reduce((sum, f) => sum + (Number(f.amount) || 0), 0),
      pendingRefunds,
      laundryRevenue,
      activeLaundrySubscribers,
      monthlyRevenue,
      laundryAnalytics: {
        totalRequests: laundryRequests.length,
        pendingRequests: laundryRequests.filter((r) => r.status === 'SUBMITTED').length,
        currentlyWashing: laundryRequests.filter((r) => r.status === 'WASHING').length,
        washCompleted: laundryRequests.filter((r) => r.status === 'WASH COMPLETED').length,
        readyForCollection: laundryRequests.filter((r) => r.status === 'READY FOR COLLECTION').length,
        collectedRequests: laundryRequests.filter((r) => r.status === 'COLLECTED').length,
        recentRequests: laundryRequests.slice(0, 6)
      },
      sharingOccupancy: Object.entries(sharingMap).map(([sharing, data]) => ({
        sharing: Number(sharing),
        ...data,
        occupancyRate: data.totalBeds > 0 ? Math.round((data.bookedBeds / data.totalBeds) * 100) : 0
      }))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAdminNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ recipientRole: 'admin' })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.markAdminNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { recipientRole: 'admin', isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ message: 'Admin notifications marked as read.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const formatCurrency = (val, useRupee = true) => `${useRupee ? '₹' : 'Rs. '}${(Number(val) || 0).toLocaleString('en-IN')}`;

const escapeCsv = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

exports.exportReport = async (req, res) => {
  try {
    const { type } = req.params;
    const format = (req.query.format || 'csv').toLowerCase();

    let title = '';
    let headers = [];
    let rows = [];

    if (type === 'students') {
      title = 'Student List Report';
      headers = ['Roll Number', 'Name', 'Email', 'Mobile', 'Block', 'Status'];
      const students = await User.find({ role: 'student' }).select('-password').sort({ userId: 1 }).lean();
      rows = students.map((s) => [s.userId, s.name, s.email, s.mobileNumber || '-', s.assignedBlock || '-', s.isActive === false ? 'Inactive' : 'Active']);
    } else if (type === 'rooms') {
      title = 'Room Details Report';
      headers = ['Room No', 'Block', 'Gender', 'Type', 'Sharing', 'Rate', 'Available Beds'];
      const rooms = await Room.find({ isDeleted: { $ne: true } }).sort({ block: 1, roomNumber: 1 }).lean();
      rows = rooms.map((r) => [
        r.roomNumber,
        r.block,
        r.gender,
        r.type,
        `${r.sharing} Sharing`,
        formatCurrency(r.price, true),
        `${r.beds.filter((b) => b.status === 'Available').length}/${r.beds.length}`
      ]);
    } else if (type === 'bookings') {
      title = 'Booking Report';
      headers = ['Booking ID', 'Student', 'Room', 'Bed', 'Status', 'Total Paid', 'Date'];
      const bookings = await Booking.find().populate('studentId roomId').sort({ createdAt: -1 }).lean();
      rows = bookings.map((b) => [
        String(b._id).slice(-8),
        b.studentId?.userId || '-',
        b.roomId ? `${b.roomId.block}-${b.roomId.roomNumber}` : '-',
        b.bedNumber,
        b.status,
        formatCurrency(b.totalAmount || b.roomPrice || 0, true),
        new Date(b.createdAt).toLocaleDateString('en-IN')
      ]);
    } else if (type === 'finance') {
      title = 'Finance Report';
      headers = ['Transaction ID', 'Student', 'Room Amt', 'Laundry Amt', 'Total Paid', 'Status', 'Date'];
      const logs = await FinanceLog.find({ isDeleted: { $ne: true } }).populate('studentId').sort({ createdAt: -1 }).lean();
      rows = logs.map((f) => [
        String(f._id).slice(-8),
        f.studentId?.userId || '-',
        formatCurrency(f.roomAmount || f.amount, true),
        formatCurrency(f.laundryAmount || 0, true),
        formatCurrency(f.amount, true),
        f.status,
        new Date(f.createdAt).toLocaleDateString('en-IN')
      ]);
    } else if (type === 'refunds') {
      title = 'Refund Report';
      headers = ['Transaction ID', 'Student', 'Refund Amt', 'Refund Status', 'Refund Ref', 'Refund Date'];
      const logs = await FinanceLog.find({ refundStatus: { $ne: 'NONE' } }).populate('studentId').sort({ createdAt: -1 }).lean();
      rows = logs.map((f) => [
        String(f._id).slice(-8),
        f.studentId?.userId || '-',
        formatCurrency(f.refundAmount || f.amount, true),
        f.refundStatus,
        f.refundTransactionId || '-',
        f.refundDate ? new Date(f.refundDate).toLocaleDateString('en-IN') : '-'
      ]);
    } else if (type === 'laundry') {
      title = 'Laundry Subscription Report';
      headers = ['Student', 'Price Paid', 'Total Washes', 'Used', 'Remaining', 'Status', 'Expires'];
      const subs = await LaundrySubscription.find().populate('studentId').sort({ createdAt: -1 }).lean();
      rows = subs.map((s) => [
        s.studentId?.userId || '-',
        formatCurrency(s.pricePaid, true),
        s.totalWashes,
        s.usedWashes,
        s.remainingWashes,
        s.status,
        new Date(s.expiresAt).toLocaleDateString('en-IN')
      ]);
    } else {
      return res.status(400).json({ message: 'Invalid report type.' });
    }

    if (format === 'pdf') {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const regularFontPath = 'C:\\Windows\\Fonts\\segoeui.ttf';
      const boldFontPath = 'C:\\Windows\\Fonts\\segoeuib.ttf';
      const hasSegoe = fs.existsSync(regularFontPath);
      const regularFont = hasSegoe ? 'AppRegular' : 'Helvetica';
      const boldFont = hasSegoe && fs.existsSync(boldFontPath) ? 'AppBold' : regularFont;
      if (hasSegoe) doc.registerFont('AppRegular', regularFontPath);
      if (hasSegoe && fs.existsSync(boldFontPath)) doc.registerFont('AppBold', boldFontPath);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="HostelEase_${type}_report.pdf"`);
      doc.pipe(res);

      doc.fillColor('#0d9488').font(boldFont).fontSize(18).text(`HostelEase – ${title}`, 40, 40);
      doc.fillColor('#475569').font(regularFont).fontSize(9).text(`Generated: ${new Date().toLocaleString('en-IN')}`, 40, 64);

      const colWidth = 515 / headers.length;
      let y = 90;
      doc.rect(40, y, 515, 22).fill('#f1f5f9');
      headers.forEach((h, i) => {
        doc.fillColor('#0f172a').font(boldFont).fontSize(8.5).text(h, 44 + i * colWidth, y + 6, { width: colWidth - 6 });
      });
      y += 26;

      rows.forEach((row) => {
        if (y > 760) {
          doc.addPage();
          y = 40;
        }
        row.forEach((cell, i) => {
          doc.fillColor('#334155').font(regularFont).fontSize(8).text(String(cell ?? ''), 44 + i * colWidth, y, { width: colWidth - 6 });
        });
        y += 18;
      });

      if (rows.length === 0) {
        doc.fillColor('#64748b').font(regularFont).fontSize(10).text('No records found.', 40, y + 10);
      }

      doc.end();
      return;
    }

    // Default: UTF-8 BOM CSV for Excel
    const csvLines = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))];
    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="HostelEase_${type}_report.csv"`);
    res.send(csvContent);
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: error.message });
    }
  }
};

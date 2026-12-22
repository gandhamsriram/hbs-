const Room = require('../models/Room');
const Booking = require('../models/Booking');
const FinanceLog = require('../models/FinanceLog');
const User = require('../models/User');
const Notification = require('../models/Notification');
const LaundrySubscription = require('../models/LaundrySubscription');
const { getOrCreateSettings } = require('./laundry');
const { sendEmail } = require('../utils/mailer');
const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const fs = require('fs');

const SHARING_CATEGORIES = [2, 3, 4, 5, 6];

const buildBlockFilter = (user, queryBlock) => {
  const blockFilter = user.assignedBlock || queryBlock;
  if (!blockFilter) return null;
  const blockName = blockFilter.replace(/^Block\s+/i, '').trim();
  return { $regex: new RegExp(`^(Block\\s+)?${blockName}$`, 'i') };
};

exports.getSharingAvailability = async (req, res) => {
  try {
    const { gender, block } = req.query;
    const filter = { isDeleted: { $ne: true } };
    if (gender) filter.gender = gender;

    const blockRegex = buildBlockFilter(req.user, block);
    if (blockRegex) filter.block = blockRegex;

    const rooms = await Room.find(filter).lean();

    const summary = SHARING_CATEGORIES.map((sharing) => {
      const matching = rooms.filter((r) => r.sharing === sharing);
      const availableRooms = matching.filter((r) =>
        Array.isArray(r.beds) && r.beds.some((b) => b.status === 'Available')
      );
      const availableBeds = availableRooms.reduce(
        (sum, r) => sum + r.beds.filter((b) => b.status === 'Available').length,
        0
      );

      const prices = availableRooms
        .map((r) => r.price)
        .filter((p) => typeof p === 'number' && p >= 0);

      const minPrice = prices.length > 0 ? Math.min(...prices) : null;
      const maxPrice = prices.length > 0 ? Math.max(...prices) : null;

      return {
        sharing,
        availableRooms: availableRooms.length,
        availableBeds,
        minPrice,
        maxPrice
      };
    });

    res.json(summary);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAvailableRooms = async (req, res) => {
  try {
    const { block, gender, type, sharing, search, sort } = req.query;
    const filter = { isDeleted: { $ne: true } };
    if (gender) filter.gender = gender;
    if (type && type !== 'ALL') filter.type = type;

    if (sharing) {
      const sharingNums = String(sharing)
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => !Number.isNaN(n) && n > 0);
      if (sharingNums.length === 1) filter.sharing = sharingNums[0];
      else if (sharingNums.length > 1) filter.sharing = { $in: sharingNums };
    }

    const blockRegex = buildBlockFilter(req.user, block);
    if (blockRegex) filter.block = blockRegex;

    // Guard against IDOR if student tries to query a different block than assigned
    if (req.user.role === 'student' && req.user.assignedBlock && block) {
      const assignedBase = req.user.assignedBlock.replace(/^Block\s+/i, '').trim().toLowerCase();
      const queryBase = block.replace(/^Block\s+/i, '').trim().toLowerCase();
      if (assignedBase !== queryBase) {
        return res.status(403).json({ message: 'Cannot access rooms outside your assigned block.' });
      }
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      filter.$or = [
        { roomNumber: { $regex: q, $options: 'i' } },
        { block: { $regex: q, $options: 'i' } }
      ];
    }

    const rooms = await Room.find(filter).lean();
    // Only return rooms that have at least one genuinely Available bed
    let availableRooms = rooms.filter(
      (r) => Array.isArray(r.beds) && r.beds.some((b) => b.status === 'Available')
    );

    if (sort === 'price_asc') {
      availableRooms.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (sort === 'price_desc') {
      availableRooms.sort((a, b) => (b.price || 0) - (a.price || 0));
    } else if (sort === 'available_desc') {
      availableRooms.sort(
        (a, b) =>
          b.beds.filter((bd) => bd.status === 'Available').length -
          a.beds.filter((bd) => bd.status === 'Available').length
      );
    }

    res.json(availableRooms);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.selectRoom = async (req, res) => {
  try {
    const { roomId, bedNumber } = req.body;
    
    // Check if user already booked
    const existingConfirmed = await Booking.findOne({ studentId: req.user.id, status: 'Confirmed' });
    if (existingConfirmed) {
      return res.status(400).json({ message: 'You already have a confirmed booking.' });
    }
    
    // Check if room and bed exist and is not booked
    const room = await Room.findById(roomId);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    
    // Find bed
    const bed = room.beds.find(b => b.bedNumber === bedNumber);
    if (!bed) return res.status(404).json({ message: 'Bed not found' });
    if (bed.status === 'Booked') return res.status(400).json({ message: 'Bed is already booked' });

    res.json({ message: 'Room available, proceed to payment.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.payForRoom = async (req, res) => {
  try {
    const { roomId, bedNumber, includeLaundry } = req.body;
    const targetBedNumber = Number(bedNumber);

    const existingConfirmed = await Booking.findOne({ studentId: req.user.id, status: 'Confirmed' });
    if (existingConfirmed) {
      return res.status(400).json({ message: 'You already have a confirmed booking.' });
    }

    // Atomic conditional update to prevent two students from booking the same bed simultaneously
    const room = await Room.findOneAndUpdate(
      {
        _id: roomId,
        isDeleted: { $ne: true },
        beds: { $elemMatch: { bedNumber: targetBedNumber, status: 'Available' } }
      },
      {
        $set: {
          'beds.$.status': 'Booked',
          'beds.$.studentId': req.user.id
        }
      },
      { new: true }
    );

    if (!room) {
      return res.status(400).json({ message: 'Room was already booked by another student.' });
    }

    let roomAmount = typeof room.price === 'number' && room.price > 0 ? room.price : 0;
    if (!roomAmount) {
      if (room.sharing === 2 && room.type === 'AC') roomAmount = 130000;
      else if (room.sharing === 2 && room.type === 'Non-AC') roomAmount = 100000;
      else if (room.sharing === 4 && room.type === 'AC') roomAmount = 80000;
      else if (room.sharing === 4 && room.type === 'Non-AC') roomAmount = 50000;
    }

    const laundrySettings = await getOrCreateSettings();
    const wantLaundry = Boolean(includeLaundry) && laundrySettings.enabled;
    const laundryAmount = wantLaundry ? laundrySettings.price : 0;
    const totalAmount = roomAmount + laundryAmount;

    const booking = new Booking({
      studentId: req.user.id,
      roomId,
      bedNumber: targetBedNumber,
      status: 'Confirmed',
      paymentStatus: 'Success',
      roomPrice: roomAmount,
      laundryPrice: laundryAmount,
      totalAmount,
      laundrySelected: wantLaundry,
      laundryIncluded: wantLaundry,
      messIncluded: true
    });
    await booking.save();

    const receiptNumber = `HE-${new Date().getFullYear()}-${String(booking._id).slice(-6).toUpperCase()}`;
    const log = new FinanceLog({
      bookingId: booking._id,
      studentId: req.user.id,
      roomId: room._id,
      amount: totalAmount,
      roomAmount,
      laundryAmount,
      status: 'Success',
      paymentMethod: req.body.paymentMethod || 'Online Payment',
      receiptNumber
    });
    await log.save();

    let laundrySub = null;
    if (wantLaundry) {
      const expiresAt = new Date(Date.now() + (laundrySettings.validityDays || 365) * 86400000);
      laundrySub = await LaundrySubscription.create({
        studentId: req.user.id,
        bookingId: booking._id,
        financeLogId: log._id,
        pricePaid: laundryAmount,
        totalWashes: laundrySettings.totalWashes,
        usedWashes: 0,
        remainingWashes: laundrySettings.totalWashes,
        validityLabel: laundrySettings.validityLabel,
        expiresAt,
        status: 'Active',
        paymentStatus: 'Success'
      });
      booking.laundrySubscriptionId = laundrySub._id;
      await booking.save();
    }

    const notificationsToCreate = [
      {
        studentId: req.user.id,
        bookingId: booking._id,
        title: 'Booking Confirmed & Room Allocated',
        message: `Payment of ₹${totalAmount.toLocaleString('en-IN')} succeeded. Room ${room.roomNumber} (Block ${room.block}, Bed ${targetBedNumber}) is allocated to you.`,
        type: 'success'
      }
    ];
    if (wantLaundry && laundrySub) {
      notificationsToCreate.push({
        studentId: req.user.id,
        bookingId: booking._id,
        title: 'Laundry Subscription Active',
        message: `Annual laundry subscription (₹${laundryAmount.toLocaleString('en-IN')}, ${laundrySub.totalWashes} washes) is now active.`,
        type: 'info'
      });
    }
    await Notification.insertMany(notificationsToCreate);

    const studentUser = await User.findById(req.user.id).select('name email userId').lean();
    if (studentUser?.email) {
      sendEmail({
        to: studentUser.email,
        subject: `HostelEase – Booking & Payment Confirmed (${receiptNumber})`,
        text: `Hello ${studentUser.name || studentUser.userId},\n\nYour booking for Room ${room.roomNumber} (Block ${room.block}, Bed ${targetBedNumber}) is confirmed.\nTotal Paid: ₹${totalAmount.toLocaleString('en-IN')}\nTransaction ID: ${log._id}\nReceipt No: ${receiptNumber}\n\nThank you,\nHostelEase Administration`
      }).catch(() => {});
    }

    if (req.io) {
      req.io.emit('roomBooked', { roomId, bedNumber: targetBedNumber });
      req.io.emit('roomsChanged');
      req.io.emit('financeUpdated', { studentId: req.user.id, bookingId: booking._id });
      if (wantLaundry && laundrySub) {
        req.io.emit('laundryUpdated', { studentId: req.user.id, subscriptionId: laundrySub._id });
      }
      req.io.emit('notificationCreated', { studentId: req.user.id });
    }

    return res.json({
      message: 'Payment successful, booking confirmed!',
      status: 'Success',
      bookingId: booking._id,
      transactionId: log._id,
      receiptNumber,
      amount: totalAmount,
      roomPrice: roomAmount,
      laundryPrice: laundryAmount,
      laundryIncluded: wantLaundry,
      laundrySubscription: laundrySub,
      messIncluded: true,
      roomNumber: room.roomNumber,
      block: room.block,
      bedNumber: targetBedNumber,
      sharing: room.sharing,
      type: room.type,
      paymentDate: log.createdAt
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyBookings = async (req, res) => {
  try {
    const [bookings, studentUser] = await Promise.all([
      Booking.find({ studentId: req.user.id })
        .populate('roomId')
        .populate('laundrySubscriptionId')
        .lean(),
      User.findById(req.user.id).select('email userId name').lean()
    ]);
    const bookingIds = bookings.map((b) => b._id);
    const logs = await FinanceLog.find({
      bookingId: { $in: bookingIds },
      studentId: req.user.id,
      status: 'Success'
    }).lean();

    const logByBookingId = new Map(logs.map((l) => [String(l.bookingId), l]));
    const now = new Date();

    const enriched = bookings.map((b) => {
      const log = logByBookingId.get(String(b._id));
      let sub = b.laundrySubscriptionId || null;
      if (sub && sub.status === 'Active' && new Date(sub.expiresAt) < now) {
        sub = { ...sub, status: 'Expired' };
      }
      return {
        ...b,
        studentEmail: studentUser?.email || '',
        studentRollNumber: studentUser?.userId || '',
        laundryIncluded: Boolean(b.laundrySelected || b.laundryIncluded),
        laundrySelected: Boolean(b.laundrySelected || b.laundryIncluded),
        laundrySubscription: sub,
        messIncluded: b.messIncluded !== false,
        roomPrice: b.roomPrice || (log ? log.roomAmount || log.amount : 0),
        laundryPrice: b.laundryPrice || (log ? log.laundryAmount || 0 : 0),
        totalAmount: b.totalAmount || (log ? log.amount : 0),
        transactionId: log ? log._id : null,
        amountPaid: log ? log.amount : null,
        receiptNumber: log ? log.receiptNumber : null,
        paymentDate: log ? log.createdAt : b.createdAt,
        paymentMethod: log ? log.paymentMethod : null,
        refundAmount: log && log.refundAmount != null ? log.refundAmount : b.refundAmount,
        refundStatus: log && log.refundStatus && log.refundStatus !== 'NONE' ? log.refundStatus : b.refundStatus || 'NONE',
        refundTransactionId: log && log.refundTransactionId ? log.refundTransactionId : b.refundTransactionId,
        refundDate: log && log.refundDate ? log.refundDate : b.refundDate
      };
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const formatINRText = (amount, useRupeeSymbol) => {
  const num = Number(amount) || 0;
  return `${useRupeeSymbol ? '₹' : 'Rs. '}${num.toLocaleString('en-IN')}`;
};

exports.downloadBookingReceipt = async (req, res) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid booking ID.' });
    }

    const booking = await Booking.findOne({ _id: bookingId, studentId: req.user.id })
      .populate('roomId')
      .lean();

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    if (booking.paymentStatus !== 'Success') {
      return res.status(400).json({ message: 'Receipt is only available for successfully paid bookings.' });
    }

    const financeLog = await FinanceLog.findOne({
      bookingId: booking._id,
      studentId: req.user.id,
      status: 'Success'
    }).lean();

    if (!financeLog) {
      return res.status(400).json({ message: 'Verified payment transaction not found.' });
    }

    const student = await User.findById(req.user.id).select('-password').lean();
    if (!student) {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    const receiptNumber =
      financeLog.receiptNumber ||
      `HE-${new Date(financeLog.createdAt).getFullYear()}-${String(booking._id).slice(-6).toUpperCase()}`;

    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    const regularFontPath = 'C:\\Windows\\Fonts\\segoeui.ttf';
    const boldFontPath = 'C:\\Windows\\Fonts\\segoeuib.ttf';
    const hasSegoeRegular = fs.existsSync(regularFontPath);
    const hasSegoeBold = fs.existsSync(boldFontPath);

    let regularFont = 'Helvetica';
    let boldFont = 'Helvetica-Bold';
    let useRupeeSymbol = false;

    if (hasSegoeRegular) {
      doc.registerFont('AppRegular', regularFontPath);
      regularFont = 'AppRegular';
      boldFont = hasSegoeBold ? 'AppBold' : 'AppRegular';
      if (hasSegoeBold) doc.registerFont('AppBold', boldFontPath);
      useRupeeSymbol = true;
    }

    const safeRoll = String(student.userId || 'STUDENT').replace(/[^A-Za-z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="HostelEase_Payment_Receipt_${safeRoll}.pdf"`);
    doc.pipe(res);

    const primary = '#0d9488';
    const dark = '#0f172a';
    const muted = '#475569';
    const border = '#cbd5e1';

    // Header Banner
    doc.rect(50, 45, 495, 78).fill(primary);
    doc.fillColor('#ffffff').font(boldFont).fontSize(20).text('HostelEase', 68, 56);
    doc.font(regularFont).fontSize(9.5).text('Room Booking & Management Platform', 68, 80);
    doc.font(boldFont).fontSize(11).text('PAYMENT RECEIPT', 68, 96);
    doc.font(boldFont).fontSize(11).text('STATUS: SUCCESS', 400, 65, { width: 130, align: 'right' });
    doc.font(regularFont).fontSize(9).text(`Receipt No: ${receiptNumber}`, 360, 86, { width: 170, align: 'right' });

    let y = 140;
    doc.fillColor(muted).font(regularFont).fontSize(9).text(`Transaction ID: ${financeLog._id}`, 50, y);
    doc.text(`Issued On: ${new Date().toLocaleString('en-IN')}`, 340, y, { width: 205, align: 'right' });

    const drawSectionHeader = (title) => {
      y += 18;
      doc.rect(50, y, 495, 22).fill('#f1f5f9');
      doc.fillColor(dark).font(boldFont).fontSize(10.5).text(title, 60, y + 6);
      y += 30;
    };

    const drawRow = (label, value, isBoldValue = false) => {
      doc.fillColor(muted).font(regularFont).fontSize(10).text(label, 60, y, { width: 190 });
      doc.fillColor(dark).font(isBoldValue ? boldFont : regularFont).fontSize(10).text(String(value), 255, y, { width: 280, align: 'right' });
      y += 19;
    };

    // Student Details
    drawSectionHeader('STUDENT DETAILS');
    drawRow('Student Name', student.name || 'N/A');
    drawRow('Student Roll Number', student.userId || 'N/A');
    drawRow('Email Address', student.email || 'N/A');
    if (student.mobileNumber) {
      drawRow('Mobile Number', student.mobileNumber);
    }

    // Room Booking Details
    const room = booking.roomId || {};
    drawSectionHeader('ROOM BOOKING DETAILS');
    drawRow('Hostel Name', room.block ? `Hostel Block ${room.block}` : 'N/A');
    drawRow('Block', room.block || 'N/A');
    drawRow('Room Number', room.roomNumber || 'N/A');
    if (booking.bedNumber) {
      drawRow('Bed Number', `Bed ${booking.bedNumber}`);
    }
    drawRow('Sharing Capacity', room.sharing ? `${room.sharing} Sharing` : 'N/A');
    drawRow('Room Type', room.type || 'N/A');
    drawRow('Booking Date', new Date(booking.createdAt).toLocaleString('en-IN'));

    // Payment Details
    const roomAmt = booking.roomPrice || financeLog.roomAmount || financeLog.amount;
    const laundryAmt = booking.laundryPrice || financeLog.laundryAmount || 0;
    const formattedRoom = formatINRText(roomAmt, useRupeeSymbol);
    const formattedTotal = formatINRText(financeLog.amount, useRupeeSymbol);
    const laundryLabel = booking.laundrySelected
      ? `${formatINRText(laundryAmt, useRupeeSymbol)} (Annual Subscription)`
      : `Not Selected (${formatINRText(0, useRupeeSymbol)})`;

    drawSectionHeader('PAYMENT DETAILS');
    drawRow('Room Price', formattedRoom);
    drawRow('Mess Service', 'Included');
    drawRow('Laundry Subscription', laundryLabel);
    drawRow('Payment Method', financeLog.paymentMethod || 'Online Payment');
    drawRow('Transaction ID', String(financeLog._id));
    drawRow('Payment Date & Time', new Date(financeLog.createdAt).toLocaleString('en-IN'));
    drawRow('Payment Status', 'SUCCESS', true);

    y += 6;
    doc.moveTo(50, y).lineTo(545, y).strokeColor(border).stroke();
    y += 10;
    doc.fillColor(dark).font(boldFont).fontSize(12).text('Total Amount Paid', 60, y);
    doc.fillColor(primary).font(boldFont).fontSize(13).text(formattedTotal, 255, y, { width: 280, align: 'right' });

    // Footer
    const footerY = 740;
    doc.moveTo(50, footerY - 12).lineTo(545, footerY - 12).strokeColor(border).stroke();
    doc.fillColor(dark).font(boldFont).fontSize(10).text('Thank you for choosing HostelEase.', 50, footerY, { width: 495, align: 'center' });
    doc.fillColor(muted).font(regularFont).fontSize(9).text('Please keep this receipt for future reference.', 50, footerY + 16, { width: 495, align: 'center' });

    doc.end();
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: 'Failed to generate receipt', error: error.message });
    }
  }
};

exports.downloadRefundReceipt = async (req, res) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid booking ID.' });
    }

    const booking = await Booking.findOne({ _id: bookingId, studentId: req.user.id })
      .populate('roomId')
      .lean();

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const financeLog = await FinanceLog.findOne({
      bookingId: booking._id,
      studentId: req.user.id,
      status: 'Success'
    }).lean();

    if (!financeLog || (financeLog.refundStatus !== 'REFUND CREDITED' && financeLog.refundStatus !== 'REFUNDED')) {
      return res.status(400).json({ message: 'Refund receipt is only available after the refund is credited.' });
    }

    const student = await User.findById(req.user.id).select('-password').lean();
    if (!student) {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const regularFontPath = 'C:\\Windows\\Fonts\\segoeui.ttf';
    const boldFontPath = 'C:\\Windows\\Fonts\\segoeuib.ttf';
    const hasSegoeRegular = fs.existsSync(regularFontPath);
    const hasSegoeBold = fs.existsSync(boldFontPath);

    let regularFont = 'Helvetica';
    let boldFont = 'Helvetica-Bold';
    let useRupeeSymbol = false;

    if (hasSegoeRegular) {
      doc.registerFont('AppRegular', regularFontPath);
      regularFont = 'AppRegular';
      boldFont = hasSegoeBold ? 'AppBold' : 'AppRegular';
      if (hasSegoeBold) doc.registerFont('AppBold', boldFontPath);
      useRupeeSymbol = true;
    }

    const safeRoll = String(student.userId || 'STUDENT').replace(/[^A-Za-z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="HostelEase_Refund_Receipt_${safeRoll}.pdf"`);
    doc.pipe(res);

    const primary = '#0d9488';
    const dark = '#0f172a';
    const muted = '#475569';
    const border = '#cbd5e1';

    doc.rect(50, 45, 495, 78).fill(primary);
    doc.fillColor('#ffffff').font(boldFont).fontSize(20).text('HostelEase', 68, 56);
    doc.font(regularFont).fontSize(9.5).text('Room Booking & Management Platform', 68, 80);
    doc.font(boldFont).fontSize(11).text('REFUND RECEIPT', 68, 96);
    doc.font(boldFont).fontSize(10).text('STATUS: REFUND CREDITED', 370, 65, { width: 160, align: 'right' });

    let y = 140;
    doc.fillColor(muted).font(regularFont).fontSize(9).text(`Original Transaction ID: ${financeLog._id}`, 50, y);
    doc.text(`Issued On: ${new Date().toLocaleString('en-IN')}`, 340, y, { width: 205, align: 'right' });

    const drawSectionHeader = (title) => {
      y += 18;
      doc.rect(50, y, 495, 22).fill('#f1f5f9');
      doc.fillColor(dark).font(boldFont).fontSize(10.5).text(title, 60, y + 6);
      y += 30;
    };

    const drawRow = (label, value, isBoldValue = false) => {
      doc.fillColor(muted).font(regularFont).fontSize(10).text(label, 60, y, { width: 190 });
      doc.fillColor(dark).font(isBoldValue ? boldFont : regularFont).fontSize(10).text(String(value), 255, y, { width: 280, align: 'right' });
      y += 19;
    };

    drawSectionHeader('STUDENT DETAILS');
    drawRow('Student Name', student.name || 'N/A');
    drawRow('Student Roll Number', student.userId || 'N/A');
    drawRow('Email Address', student.email || 'N/A');

    const room = booking.roomId || {};
    drawSectionHeader('CANCELLED BOOKING DETAILS');
    drawRow('Hostel Name', room.block ? `Hostel Block ${room.block}` : 'N/A');
    drawRow('Room Number', room.roomNumber || 'N/A');
    drawRow('Bed Number', booking.bedNumber ? `Bed ${booking.bedNumber}` : 'N/A');
    drawRow('Cancellation Date', booking.cancelledAt ? new Date(booking.cancelledAt).toLocaleString('en-IN') : 'N/A');

    const formattedRefund = formatINRText(financeLog.refundAmount ?? financeLog.amount, useRupeeSymbol);
    drawSectionHeader('REFUND DETAILS');
    drawRow('Original Amount Paid', formatINRText(financeLog.amount, useRupeeSymbol));
    drawRow('Refund Amount', formattedRefund, true);
    drawRow('Refund Transaction ID', financeLog.refundTransactionId || 'N/A');
    drawRow('Refund Date', financeLog.refundDate ? new Date(financeLog.refundDate).toLocaleString('en-IN') : 'N/A');
    drawRow('Refund Status', 'REFUND CREDITED', true);

    const footerY = 740;
    doc.moveTo(50, footerY - 12).lineTo(545, footerY - 12).strokeColor(border).stroke();
    doc.fillColor(dark).font(boldFont).fontSize(10).text('Thank you for choosing HostelEase.', 50, footerY, { width: 495, align: 'center' });
    doc.fillColor(muted).font(regularFont).fontSize(9).text('Please keep this refund receipt for future reference.', 50, footerY + 16, { width: 495, align: 'center' });

    doc.end();
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: 'Failed to generate refund receipt', error: error.message });
    }
  }
};

exports.getMyNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ studentId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.markNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { studentId: req.user.id, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ message: 'Notifications marked as read.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password').lean();
    if (!user) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }

    const [confirmedBooking, latestBooking, laundrySub] = await Promise.all([
      Booking.findOne({ studentId: req.user.id, status: 'Confirmed' }).populate('roomId').lean(),
      Booking.findOne({ studentId: req.user.id }).sort({ createdAt: -1 }).lean(),
      LaundrySubscription.findOne({ studentId: req.user.id }).sort({ createdAt: -1 }).lean()
    ]);

    const profile = {
      name: user.name,
      rollNumber: user.userId,
      email: user.email,
      mobileVerified: Boolean(user.mobileVerified),
      mobileVerifiedAt: user.mobileVerifiedAt || null,
      profilePhoto: user.profilePhoto || '',
      emergencyContact: user.emergencyContact || '',
      bookingStatus: confirmedBooking ? 'Active' : latestBooking ? latestBooking.status : 'No Booking'
    };

    if (user.mobileNumber) profile.mobileNumber = user.mobileNumber;
    if (user.gender) profile.gender = user.gender;
    if (user.course) profile.course = user.course;
    if (user.branch) profile.branch = user.branch;
    if (user.yearOfStudy) profile.yearOfStudy = user.yearOfStudy;

    if (confirmedBooking && confirmedBooking.roomId) {
      profile.roomNumber = confirmedBooking.roomId.roomNumber;
      profile.hostelName = confirmedBooking.roomId.block;
      if (!profile.gender && confirmedBooking.roomId.gender) {
        profile.gender = confirmedBooking.roomId.gender;
      }
    } else if (user.assignedBlock) {
      profile.hostelName = user.assignedBlock;
    }

    if (laundrySub) {
      const isExpired = laundrySub.status === 'Active' && new Date(laundrySub.expiresAt) < new Date();
      profile.laundrySubscription = {
        status: isExpired ? 'Expired' : laundrySub.status,
        totalWashes: laundrySub.totalWashes,
        usedWashes: laundrySub.usedWashes,
        remainingWashes: laundrySub.remainingWashes,
        expiresAt: laundrySub.expiresAt
      };
    }

    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateMyProfile = async (req, res) => {
  try {
    const { mobileNumber, email, emergencyContact } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Student profile not found.' });

    if (mobileNumber !== undefined) {
      user.mobileNumber = String(mobileNumber).trim();
    }
    if (email !== undefined && String(email).trim()) user.email = String(email).trim();
    if (emergencyContact !== undefined) user.emergencyContact = String(emergencyContact).trim();

    await user.save();
    if (req.io) {
      req.io.emit('studentsChanged', { studentId: user._id });
    }
    res.json({ message: 'Profile updated successfully.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

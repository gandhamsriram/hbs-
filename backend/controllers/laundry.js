const crypto = require('crypto');
const LaundrySettings = require('../models/LaundrySettings');
const LaundrySubscription = require('../models/LaundrySubscription');
const LaundryRequest = require('../models/LaundryRequest');
const Booking = require('../models/Booking');
const User = require('../models/User');
const Notification = require('../models/Notification');

async function getOrCreateSettings() {
  let settings = await LaundrySettings.findOne();
  if (!settings) {
    settings = await LaundrySettings.create({
      enabled: true,
      price: 4800,
      totalWashes: 40,
      validityLabel: 'One Academic Year',
      validityDays: 365
    });
  }
  return settings;
}

exports.getOrCreateSettings = getOrCreateSettings;

exports.getLaundryConfig = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json(settings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateLaundryConfig = async (req, res) => {
  try {
    const { enabled, price, totalWashes, validityLabel, validityDays } = req.body;
    const settings = await getOrCreateSettings();
    req.previousState = settings.toObject();

    if (typeof enabled === 'boolean') settings.enabled = enabled;
    if (price !== undefined) {
      const numPrice = Number(price);
      if (Number.isNaN(numPrice) || numPrice < 0) {
        return res.status(400).json({ message: 'Valid subscription price is required.' });
      }
      settings.price = numPrice;
    }
    if (totalWashes !== undefined) {
      const numWashes = Number(totalWashes);
      if (!Number.isInteger(numWashes) || numWashes < 1) {
        return res.status(400).json({ message: 'Total washes must be at least 1.' });
      }
      settings.totalWashes = numWashes;
    }
    if (typeof validityLabel === 'string' && validityLabel.trim()) {
      settings.validityLabel = validityLabel.trim();
    }
    if (validityDays !== undefined) {
      const days = Number(validityDays);
      if (!Number.isInteger(days) || days < 1) {
        return res.status(400).json({ message: 'Validity days must be at least 1.' });
      }
      settings.validityDays = days;
    }

    await settings.save();
    res.json({ message: 'Laundry subscription settings updated for future bookings.', settings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getLaundrySubscribers = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const subscriptions = await LaundrySubscription.find()
      .populate('studentId', 'userId name email mobileNumber')
      .populate('bookingId', 'status roomId bedNumber createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const now = new Date();
    const formattedSubs = subscriptions.map((s) => {
      const effectiveStatus = s.status === 'Active' && new Date(s.expiresAt) < now ? 'Expired' : s.status;
      const reversibleLogs = (s.washLogs || []).filter(
        (w) => (w.action || 'WASH RECORDED') === 'WASH RECORDED' && (w.status || 'COMPLETED') === 'COMPLETED'
      );
      const lastCompletedWash = reversibleLogs.length > 0 ? reversibleLogs[reversibleLogs.length - 1] : null;
      return {
        ...s,
        effectiveStatus,
        canUndoWash: s.usedWashes > 0 && Boolean(lastCompletedWash),
        lastWashAt: lastCompletedWash?.washedAt || null
      };
    });

    const subscribedStudentIds = new Set(formattedSubs.map((s) => String(s.studentId?._id || s.studentId)));
    const allStudents = await User.find({ role: 'student' }).select('userId name email assignedBlock').lean();
    const nonSubscribers = allStudents.filter((st) => !subscribedStudentIds.has(String(st._id)));

    res.json({ settings, subscriptions: formattedSubs, nonSubscribers });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.recordWash = async (req, res) => {
  try {
    const existing = await LaundrySubscription.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Laundry subscription not found.' });
    }
    if (existing.status !== 'Active') {
      return res.status(400).json({ message: `Cannot record wash for ${existing.status} subscription.` });
    }
    const now = new Date();
    if (new Date(existing.expiresAt) < now) {
      existing.status = 'Expired';
      await existing.save();
      return res.status(400).json({ message: 'Subscription has expired.' });
    }
    if (existing.remainingWashes <= 0) {
      return res.status(400).json({ message: 'No remaining washes left in this subscription.' });
    }

    req.previousState = existing.toObject();
    const washId = `WSH-${now.getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const sub = await LaundrySubscription.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Active',
        remainingWashes: { $gte: 1 }
      },
      {
        $inc: { usedWashes: 1, remainingWashes: -1 },
        $push: {
          washLogs: {
            washId,
            washedAt: now,
            notes: req.body?.notes || 'Laundry wash completed',
            recordedBy: req.user.id,
            recordedByUserId: req.user.userId || 'admin',
            action: 'WASH RECORDED',
            status: 'COMPLETED'
          }
        }
      },
      { new: true }
    );

    if (!sub) {
      return res.status(409).json({ message: 'Could not record wash. Remaining washes may be 0.' });
    }

    await Notification.create({
      studentId: sub.studentId,
      bookingId: sub.bookingId,
      recipientRole: 'student',
      link: '/laundry',
      title: 'Laundry Wash Recorded',
      message: `1 wash completed (${washId}). Remaining washes: ${sub.remainingWashes} of ${sub.totalWashes}.`,
      type: 'info'
    });

    if (req.io) {
      req.io.emit('notificationCreated', { studentId: sub.studentId });
      req.io.emit('laundryUpdated', { studentId: sub.studentId, subscriptionId: sub._id });
    }

    res.json({ message: 'Wash recorded successfully.', subscription: sub });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.undoWash = async (req, res) => {
  try {
    const cleanReason = String(req.body?.reason || '').trim();
    if (!cleanReason) {
      return res.status(400).json({ message: 'Please select a reason for reversing this wash.' });
    }

    const sub = await LaundrySubscription.findById(req.params.id);
    if (!sub) {
      return res.status(404).json({ message: 'Laundry subscription not found.' });
    }
    if (sub.usedWashes <= 0 || sub.remainingWashes >= sub.totalWashes) {
      return res.status(400).json({ message: 'No completed wash available to undo.' });
    }

    // Find the most recent COMPLETED WASH RECORDED log
    const logs = sub.washLogs || [];
    let targetIdx = -1;
    for (let i = logs.length - 1; i >= 0; i--) {
      const log = logs[i];
      const action = log.action || 'WASH RECORDED';
      const status = log.status || 'COMPLETED';
      if (action === 'WASH RECORDED' && status === 'COMPLETED') {
        targetIdx = i;
        break;
      }
    }

    if (targetIdx === -1) {
      return res.status(400).json({ message: 'No reversible completed wash record found.' });
    }

    req.previousState = sub.toObject();
    const now = new Date();
    const adminUserId = req.user.userId || 'admin';
    const targetLog = logs[targetIdx];
    const origWashId = targetLog.washId || `WSH-LEGACY-${targetIdx + 1}`;

    // Atomic guard: ensure usedWashes >= 1, remainingWashes < totalWashes, and target log is still COMPLETED
    const reversedOrig = await LaundrySubscription.findOneAndUpdate(
      {
        _id: sub._id,
        usedWashes: { $gte: 1 },
        remainingWashes: { $lt: sub.totalWashes },
        [`washLogs.${targetIdx}.status`]: { $ne: 'REVERSED' }
      },
      {
        $inc: { usedWashes: -1, remainingWashes: 1 },
        $set: {
          [`washLogs.${targetIdx}.washId`]: origWashId,
          [`washLogs.${targetIdx}.action`]: 'WASH RECORDED',
          [`washLogs.${targetIdx}.status`]: 'REVERSED',
          [`washLogs.${targetIdx}.reversedAt`]: now,
          [`washLogs.${targetIdx}.reversedBy`]: req.user.id,
          [`washLogs.${targetIdx}.reversedByUserId`]: adminUserId,
          [`washLogs.${targetIdx}.reversalReason`]: cleanReason
        }
      },
      { new: true }
    );

    if (!reversedOrig) {
      return res.status(409).json({ message: 'Wash reversal could not be completed or was already reversed.' });
    }

    const updated = await LaundrySubscription.findByIdAndUpdate(
      sub._id,
      {
        $push: {
          washLogs: {
            washId: `${origWashId}-REV`,
            washedAt: now,
            notes: `Reversal of ${origWashId}`,
            recordedBy: req.user.id,
            recordedByUserId: adminUserId,
            action: 'WASH REVERSED',
            status: 'REVERSED',
            reversedAt: now,
            reversedBy: req.user.id,
            reversedByUserId: adminUserId,
            reversalReason: cleanReason
          }
        }
      },
      { new: true }
    );

    await Notification.create({
      studentId: updated.studentId,
      bookingId: updated.bookingId,
      recipientRole: 'student',
      link: '/laundry',
      title: 'Laundry Wash Reversed',
      message: `1 wash (${origWashId}) was reversed (${cleanReason}). Remaining washes: ${updated.remainingWashes} of ${updated.totalWashes}.`,
      type: 'warning'
    });

    if (req.io) {
      req.io.emit('notificationCreated', { studentId: updated.studentId });
      req.io.emit('laundryUpdated', { studentId: updated.studentId, subscriptionId: updated._id });
    }

    res.json({ message: `Wash ${origWashId} reversed successfully.`, subscription: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getWashHistory = async (req, res) => {
  try {
    const sub = await LaundrySubscription.findById(req.params.id)
      .populate('studentId', 'userId name')
      .lean();
    if (!sub) {
      return res.status(404).json({ message: 'Laundry subscription not found.' });
    }

    const history = (sub.washLogs || [])
      .map((w, idx) => ({
        washId: w.washId || `WSH-LEGACY-${idx + 1}`,
        dateTime: w.washedAt,
        action: w.action || 'WASH RECORDED',
        adminId: w.recordedByUserId || (w.recordedBy ? String(w.recordedBy) : 'System'),
        reversalReason: w.reversalReason || '',
        status: w.status || 'COMPLETED',
        reversedAt: w.reversedAt || null,
        reversedByUserId: w.reversedByUserId || ''
      }))
      .sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));

    res.json({
      rollNumber: sub.studentId?.userId || 'N/A',
      totalWashes: sub.totalWashes,
      usedWashes: sub.usedWashes,
      remainingWashes: sub.remainingWashes,
      history
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const hashCollectionToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const sanitizeStudentRequest = (r) => {
  const obj = typeof r.toObject === 'function' ? r.toObject() : { ...r };
  delete obj.collectionTokenHash;
  if (obj.status !== 'READY FOR COLLECTION') {
    delete obj.collectionTokenRaw;
    delete obj.collectionPin;
  }
  return obj;
};

exports.getStudentLaundrySummary = async (req, res) => {
  try {
    const [sub, confirmedBooking, requests] = await Promise.all([
      LaundrySubscription.findOne({ studentId: req.user.id }).sort({ createdAt: -1 }),
      Booking.findOne({ studentId: req.user.id, status: 'Confirmed', isDeleted: { $ne: true } })
        .populate('roomId', 'roomNumber block')
        .lean(),
      LaundryRequest.find({ studentId: req.user.id }).sort({ createdAt: -1 }).lean()
    ]);

    let subscription = null;
    if (sub) {
      if (sub.status === 'Active' && new Date(sub.expiresAt) < new Date()) {
        sub.status = 'Expired';
        await sub.save();
      }
      subscription = sub.toObject();
    }

    const lowBalanceWarning = Boolean(
      subscription &&
      subscription.status === 'Active' &&
      subscription.paymentStatus === 'Success' &&
      subscription.remainingWashes > 0 &&
      subscription.remainingWashes < 5
    );

    res.json({
      subscription,
      lowBalanceWarning,
      roomInfo: confirmedBooking?.roomId
        ? {
            roomNumber: confirmedBooking.roomId.roomNumber,
            block: confirmedBooking.roomId.block
          }
        : null,
      requests: requests.map(sanitizeStudentRequest)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.submitLaundryRequest = async (req, res) => {
  try {
    const student = await User.findById(req.user.id).select('userId name assignedBlock').lean();
    if (!student) {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    const sub = await LaundrySubscription.findOne({ studentId: req.user.id }).sort({ createdAt: -1 });
    if (!sub || sub.paymentStatus !== 'Success') {
      return res.status(403).json({ message: 'An active, paid laundry subscription is required to submit laundry requests.' });
    }

    if (sub.status === 'Active' && new Date(sub.expiresAt) < new Date()) {
      sub.status = 'Expired';
      await sub.save();
    }

    if (sub.status !== 'Active') {
      return res.status(403).json({ message: `Your laundry subscription is ${sub.status}. Please renew or contact admin.` });
    }

    if (sub.remainingWashes <= 0) {
      return res.status(400).json({ message: 'You have 0 washes remaining in your subscription.' });
    }

    const recentDup = await LaundryRequest.findOne({
      studentId: req.user.id,
      createdAt: { $gte: new Date(Date.now() - 10 * 1000) }
    }).lean();
    if (recentDup) {
      return res.status(429).json({ message: 'Please wait a few seconds before submitting another laundry request.' });
    }

    const activeUnwashedCount = await LaundryRequest.countDocuments({
      subscriptionId: sub._id,
      status: { $in: ['SUBMITTED', 'WASHING'] }
    });
    if (sub.remainingWashes - activeUnwashedCount < 1) {
      return res.status(400).json({
        message: 'You already have pending laundry requests equal to your remaining wash balance.'
      });
    }

    const confirmedBooking = await Booking.findOne({
      studentId: req.user.id,
      status: 'Confirmed',
      isDeleted: { $ne: true }
    })
      .populate('roomId', 'roomNumber block')
      .lean();

    const roomNumber = confirmedBooking?.roomId?.roomNumber || 'N/A';
    const block = confirmedBooking?.roomId?.block || student.assignedBlock || 'N/A';

    const requestId = `LND-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date();

    const created = await LaundryRequest.create({
      requestId,
      studentId: req.user.id,
      subscriptionId: sub._id,
      studentName: student.name || `Student ${student.userId}`,
      rollNumber: student.userId,
      roomNumber,
      block,
      washCount: 1,
      status: 'SUBMITTED',
      statusHistory: [
        {
          status: 'SUBMITTED',
          timestamp: now,
          updatedBy: req.user.id,
          note: 'Laundry request submitted by student'
        }
      ]
    });

    await Promise.all([
      Notification.create({
        studentId: req.user.id,
        recipientRole: 'student',
        link: '/laundry',
        title: 'Laundry Request Submitted',
        message: `Your laundry request ${requestId} has been submitted and is awaiting washing.`,
        type: 'info'
      }),
      Notification.create({
        studentId: null,
        recipientRole: 'admin',
        link: '/admin/laundry',
        title: 'New Laundry Request Received',
        message: `${student.name} (${student.userId}, Room ${roomNumber}) submitted laundry request ${requestId}.`,
        type: 'info'
      })
    ]);

    if (req.io) {
      req.io.emit('laundryUpdated', { studentId: req.user.id, requestId });
      req.io.emit('notificationCreated', { studentId: req.user.id });
      req.io.emit('adminNotificationCreated', { type: 'laundry', requestId });
    }

    res.status(201).json({
      message: 'Laundry request submitted successfully.',
      request: sanitizeStudentRequest(created)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAdminLaundryRequests = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      filter.$or = [
        { requestId: { $regex: q, $options: 'i' } },
        { studentName: { $regex: q, $options: 'i' } },
        { rollNumber: { $regex: q, $options: 'i' } },
        { roomNumber: { $regex: q, $options: 'i' } }
      ];
    }

    const [requests, allStats] = await Promise.all([
      LaundryRequest.find(filter)
        .populate('studentId', 'userId assignedBlock')
        .select('-collectionTokenHash -collectionTokenRaw')
        .sort({ createdAt: -1 })
        .lean(),
      LaundryRequest.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ])
    ]);

    const studentObjectIds = [...new Set(requests.map((r) => String(r.studentId?._id || r.studentId)).filter(Boolean))];
    const activeBookings = studentObjectIds.length > 0
      ? await Booking.find({
          studentId: { $in: studentObjectIds },
          status: 'Confirmed',
          isDeleted: { $ne: true }
        })
          .populate('roomId', 'roomNumber block')
          .lean()
      : [];

    const bookingByStudent = new Map(activeBookings.map((b) => [String(b.studentId), b]));

    const enrichedRequests = requests.map((r) => {
      const sid = String(r.studentId?._id || r.studentId || '');
      const liveBooking = bookingByStudent.get(sid);
      const actualRoom = (r.roomNumber && r.roomNumber !== 'N/A')
        ? r.roomNumber
        : liveBooking?.roomId?.roomNumber || 'N/A';
      const actualBlock = (r.block && r.block !== 'N/A')
        ? r.block
        : liveBooking?.roomId?.block || r.studentId?.assignedBlock || 'N/A';

      return {
        ...r,
        rollNumber: r.studentId?.userId || r.rollNumber,
        roomNumber: actualRoom,
        block: actualBlock
      };
    });

    const counts = {
      SUBMITTED: 0,
      WASHING: 0,
      'WASH COMPLETED': 0,
      'READY FOR COLLECTION': 0,
      COLLECTED: 0
    };
    let totalRequests = 0;
    allStats.forEach((row) => {
      counts[row._id] = row.count;
      totalRequests += row.count;
    });

    res.json({
      requests: enrichedRequests,
      analytics: {
        totalRequests,
        pendingRequests: counts.SUBMITTED,
        currentlyWashing: counts.WASHING,
        washCompleted: counts['WASH COMPLETED'],
        readyForCollection: counts['READY FOR COLLECTION'],
        collectedRequests: counts.COLLECTED
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const VALID_LAUNDRY_TRANSITIONS = {
  SUBMITTED: 'WASHING',
  WASHING: 'WASH COMPLETED',
  'WASH COMPLETED': 'READY FOR COLLECTION'
};

exports.updateLaundryRequestStatus = async (req, res) => {
  try {
    const { nextStatus } = req.body;
    const requestDoc = await LaundryRequest.findById(req.params.id);
    if (!requestDoc) {
      return res.status(404).json({ message: 'Laundry request not found.' });
    }

    const expectedNext = VALID_LAUNDRY_TRANSITIONS[requestDoc.status];
    if (!expectedNext || nextStatus !== expectedNext) {
      return res.status(400).json({
        message:
          requestDoc.status === 'READY FOR COLLECTION'
            ? 'Use QR code or Collection PIN verification to mark laundry as COLLECTED.'
            : `Invalid status transition from ${requestDoc.status} to ${nextStatus}.`
      });
    }

    const now = new Date();
    req.previousState = { status: requestDoc.status, washDeducted: requestDoc.washDeducted };

    if (nextStatus === 'WASHING') {
      const updated = await LaundryRequest.findOneAndUpdate(
        { _id: requestDoc._id, status: 'SUBMITTED' },
        {
          $set: { status: 'WASHING' },
          $push: {
            statusHistory: {
              status: 'WASHING',
              timestamp: now,
              updatedBy: req.user.id,
              note: 'Washing started by admin'
            }
          }
        },
        { new: true }
      ).select('-collectionTokenHash -collectionTokenRaw');

      if (!updated) {
        return res.status(409).json({ message: 'Laundry request status was already updated.' });
      }

      await Notification.create({
        studentId: updated.studentId,
        recipientRole: 'student',
        link: '/laundry',
        title: 'Laundry Washing Started',
        message: `Washing has started for your laundry request ${updated.requestId}.`,
        type: 'info'
      });

      if (req.io) {
        req.io.emit('laundryUpdated', { studentId: updated.studentId, requestId: updated.requestId });
        req.io.emit('notificationCreated', { studentId: updated.studentId });
      }

      return res.json({ message: 'Laundry marked as WASHING.', request: updated });
    }

    if (nextStatus === 'WASH COMPLETED') {
      if (requestDoc.washDeducted) {
        return res.status(409).json({ message: 'Wash has already been deducted for this request.' });
      }

      // Atomically lock and update the request first to prevent duplicate deductions
      const updatedReq = await LaundryRequest.findOneAndUpdate(
        { _id: requestDoc._id, status: 'WASHING', washDeducted: false },
        {
          $set: { status: 'WASH COMPLETED', washDeducted: true, washCompletedAt: now },
          $push: {
            statusHistory: {
              status: 'WASH COMPLETED',
              timestamp: now,
              updatedBy: req.user.id,
              note: 'Wash completed and 1 wash deducted'
            }
          }
        },
        { new: true }
      );

      if (!updatedReq) {
        return res.status(409).json({ message: 'Wash completion already processed or invalid state.' });
      }

      const updatedSub = await LaundrySubscription.findOneAndUpdate(
        {
          _id: requestDoc.subscriptionId,
          status: 'Active',
          remainingWashes: { $gte: 1 }
        },
        {
          $inc: { usedWashes: 1, remainingWashes: -1 },
          $push: {
            washLogs: {
              washedAt: now,
              notes: `Laundry Request ${requestDoc.requestId}`,
              recordedBy: req.user.id
            }
          }
        },
        { new: true }
      );

      if (!updatedSub) {
        // Rollback request status if subscription deduction failed
        await LaundryRequest.findByIdAndUpdate(requestDoc._id, {
          $set: { status: 'WASHING', washDeducted: false, washCompletedAt: null },
          $pop: { statusHistory: 1 }
        });
        return res.status(400).json({ message: 'Cannot deduct wash: subscription inactive or remaining washes are 0.' });
      }

      await Notification.create({
        studentId: updatedReq.studentId,
        recipientRole: 'student',
        link: '/laundry',
        title: 'Laundry Wash Completed',
        message: `Washing completed for ${updatedReq.requestId}. 1 wash deducted. Remaining balance: ${updatedSub.remainingWashes} washes.`,
        type: 'info'
      });

      if (req.io) {
        req.io.emit('laundryUpdated', { studentId: updatedReq.studentId, requestId: updatedReq.requestId });
        req.io.emit('notificationCreated', { studentId: updatedReq.studentId });
      }

      const cleanReq = updatedReq.toObject();
      delete cleanReq.collectionTokenHash;
      delete cleanReq.collectionTokenRaw;
      return res.json({
        message: `Wash completed. Remaining balance: ${updatedSub.remainingWashes} washes.`,
        request: cleanReq
      });
    }

    if (nextStatus === 'READY FOR COLLECTION') {
      const rawToken = crypto.randomBytes(16).toString('hex');
      const tokenHash = hashCollectionToken(rawToken);
      const pin = String(crypto.randomInt(100000, 1000000));

      const updated = await LaundryRequest.findOneAndUpdate(
        { _id: requestDoc._id, status: 'WASH COMPLETED' },
        {
          $set: {
            status: 'READY FOR COLLECTION',
            collectionReadyAt: now,
            collectionTokenRaw: rawToken,
            collectionTokenHash: tokenHash,
            collectionPin: pin
          },
          $push: {
            statusHistory: {
              status: 'READY FOR COLLECTION',
              timestamp: now,
              updatedBy: req.user.id,
              note: 'Laundry ready for collection; QR code & PIN generated'
            }
          }
        },
        { new: true }
      ).select('-collectionTokenHash -collectionTokenRaw');

      if (!updated) {
        return res.status(409).json({ message: 'Laundry request status was already updated.' });
      }

      await Notification.create({
        studentId: updated.studentId,
        recipientRole: 'student',
        link: '/laundry',
        title: 'Laundry Ready for Collection',
        message: `Your laundry (${updated.requestId}) is ready for collection. Open Laundry Services to view your QR code / PIN.`,
        type: 'success'
      });

      if (req.io) {
        req.io.emit('laundryUpdated', { studentId: updated.studentId, requestId: updated.requestId });
        req.io.emit('notificationCreated', { studentId: updated.studentId });
      }

      return res.json({ message: 'Laundry marked as READY FOR COLLECTION.', request: updated });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.verifyLaundryCollection = async (req, res) => {
  try {
    let { requestId, token, pin } = req.body || {};

    // Allow QR payload JSON string like {"requestId":"LND-...","token":"..."}
    if (typeof token === 'string' && token.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(token.trim());
        requestId = requestId || parsed.requestId;
        token = parsed.token;
      } catch (_) {
        // Treat as raw token string
      }
    }

    if (!requestId && !token) {
      return res.status(400).json({ message: 'Provide Request ID with Collection PIN or scan a valid QR token.' });
    }

    let requestDoc = null;
    if (requestId) {
      requestDoc = await LaundryRequest.findOne({ requestId: String(requestId).trim() });
    } else if (token) {
      const candidateHash = hashCollectionToken(String(token).trim());
      requestDoc = await LaundryRequest.findOne({ collectionTokenHash: candidateHash });
    }

    if (!requestDoc) {
      return res.status(404).json({ message: 'Matching laundry request not found.' });
    }

    if (requestDoc.status === 'COLLECTED') {
      return res.status(409).json({ message: 'This laundry request has already been collected.' });
    }

    if (requestDoc.status !== 'READY FOR COLLECTION') {
      return res.status(400).json({
        message: `Collection cannot be verified while status is ${requestDoc.status}. Request must be READY FOR COLLECTION.`
      });
    }

    let verified = false;
    if (token && requestDoc.collectionTokenHash) {
      const suppliedHash = hashCollectionToken(String(token).trim());
      const bufA = Buffer.from(suppliedHash, 'hex');
      const bufB = Buffer.from(requestDoc.collectionTokenHash, 'hex');
      if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
        verified = true;
      }
    } else if (pin && requestDoc.collectionPin) {
      const suppliedPin = String(pin).trim();
      const expectedPin = String(requestDoc.collectionPin);
      if (
        suppliedPin.length === expectedPin.length &&
        crypto.timingSafeEqual(Buffer.from(suppliedPin), Buffer.from(expectedPin))
      ) {
        verified = true;
      }
    }

    if (!verified) {
      return res.status(401).json({ message: 'Invalid QR token or Collection PIN. Verification failed.' });
    }

    const now = new Date();
    req.previousState = { status: requestDoc.status };

    const updated = await LaundryRequest.findOneAndUpdate(
      { _id: requestDoc._id, status: 'READY FOR COLLECTION' },
      {
        $set: {
          status: 'COLLECTED',
          collectedAt: now,
          collectedByAdminId: req.user.id,
          collectedByAdminUserId: req.user.userId || 'admin',
          collectionTokenHash: null,
          collectionTokenRaw: null,
          collectionPin: null
        },
        $push: {
          statusHistory: {
            status: 'COLLECTED',
            timestamp: now,
            updatedBy: req.user.id,
            note: `Collected & verified by ${req.user.userId || 'admin'}`
          }
        }
      },
      { new: true }
    ).select('-collectionTokenHash -collectionTokenRaw');

    if (!updated) {
      return res.status(409).json({ message: 'Collection was already completed.' });
    }

    await Notification.create({
      studentId: updated.studentId,
      recipientRole: 'student',
      link: '/laundry',
      title: 'Laundry Collected',
      message: `Your laundry request ${updated.requestId} has been verified and marked as COLLECTED.`,
      type: 'success'
    });

    if (req.io) {
      req.io.emit('laundryUpdated', { studentId: updated.studentId, requestId: updated.requestId });
      req.io.emit('notificationCreated', { studentId: updated.studentId });
    }

    res.json({
      message: `Laundry ${updated.requestId} verified and marked as COLLECTED.`,
      request: updated
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

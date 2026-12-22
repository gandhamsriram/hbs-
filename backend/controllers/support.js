const Complaint = require('../models/Complaint');
const LaundryRequest = require('../models/LaundryRequest');
const Announcement = require('../models/Announcement');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail } = require('../utils/mailer');

// Student Complaints
exports.getMyComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find({ studentId: req.user.id }).sort({ createdAt: -1 }).lean();
    res.json(complaints);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createComplaint = async (req, res) => {
  try {
    const { category, subject, description, imageAttachment } = req.body;
    if (!category || !subject || !description) {
      return res.status(400).json({ message: 'Category, subject, and description are required.' });
    }

    const complaint = await Complaint.create({
      studentId: req.user.id,
      category,
      subject: subject.trim(),
      description: description.trim(),
      imageAttachment: imageAttachment || null
    });

    await Notification.create({
      studentId: null,
      recipientRole: 'admin',
      link: '/admin/complaints',
      title: 'New Support Complaint',
      message: `${category}: ${complaint.subject}`,
      type: 'info'
    });

    if (req.io) {
      req.io.emit('complaintsChanged');
      req.io.emit('adminNotificationCreated', { type: 'complaint', complaintId: complaint._id });
    }

    res.status(201).json({ message: 'Complaint submitted successfully.', complaint });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createLaundryUnblockRequest = async (req, res) => {
  try {
    const { laundryRequestId, reason } = req.body;
    const cleanReason = String(reason || '').trim();
    if (!laundryRequestId) {
      return res.status(400).json({ message: 'Laundry request ID is required.' });
    }
    if (!cleanReason) {
      return res.status(400).json({ message: 'Please provide a short reason for requesting a code unblock.' });
    }

    const laundryReq = await LaundryRequest.findOne({
      _id: laundryRequestId,
      studentId: req.user.id
    });
    if (!laundryReq) {
      return res.status(404).json({ message: 'Laundry request not found.' });
    }
    if (laundryReq.status !== 'READY FOR COLLECTION') {
      return res.status(400).json({ message: 'Only READY FOR COLLECTION requests can be unblocked.' });
    }
    if (!laundryReq.collectionCodeLocked) {
      return res.status(400).json({ message: 'This collection code is not blocked.' });
    }

    const existingPending = await Complaint.findOne({
      studentId: req.user.id,
      laundryRequestId: laundryReq._id,
      requestType: 'LAUNDRY_CODE_UNBLOCK',
      unblockStatus: 'PENDING'
    }).lean();
    if (existingPending) {
      return res.status(409).json({
        message: `An unblock request for ${laundryReq.requestId} is already PENDING review.`
      });
    }

    const student = await User.findById(req.user.id).select('userId name').lean();
    const rollNumber = student?.userId || laundryReq.rollNumber;

    const ticket = await Complaint.create({
      studentId: req.user.id,
      category: 'Laundry Services',
      subject: `Laundry Code Unblock Request – ${laundryReq.requestId}`,
      description: cleanReason,
      priority: 'High',
      status: 'Under Review',
      requestType: 'LAUNDRY_CODE_UNBLOCK',
      laundryRequestId: laundryReq._id,
      laundryRequestCode: laundryReq.requestId,
      studentRollNumber: rollNumber,
      unblockStatus: 'PENDING'
    });

    await Notification.create({
      studentId: null,
      recipientRole: 'admin',
      link: '/admin/complaints',
      title: 'Laundry Code Unblock Request',
      message: `${rollNumber} requested to unblock collection code for ${laundryReq.requestId}.`,
      type: 'warning'
    });

    if (req.io) {
      req.io.emit('complaintsChanged');
      req.io.emit('adminNotificationCreated', { type: 'complaint', complaintId: ticket._id });
    }

    res.status(201).json({
      message: `Unblock request submitted for ${laundryReq.requestId}.`,
      complaint: ticket
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.decideLaundryUnblockRequest = async (req, res) => {
  try {
    const decision = String(req.body?.decision || '').trim().toUpperCase();
    const note = String(req.body?.note || '').trim();
    if (!['APPROVE', 'REJECT'].includes(decision)) {
      return res.status(400).json({ message: 'Decision must be APPROVE or REJECT.' });
    }

    const existing = await Complaint.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Support request not found.' });
    }
    if (existing.requestType !== 'LAUNDRY_CODE_UNBLOCK' || !existing.laundryRequestId) {
      return res.status(400).json({ message: 'This ticket is not a laundry code unblock request.' });
    }
    if (existing.unblockStatus !== 'PENDING') {
      return res.status(409).json({
        message: `This unblock request has already been ${existing.unblockStatus}.`
      });
    }

    req.previousState = {
      unblockStatus: existing.unblockStatus,
      laundryRequestCode: existing.laundryRequestCode,
      studentRollNumber: existing.studentRollNumber
    };

    const now = new Date();
    const adminUserId = req.user.userId || 'admin';
    const nextUnblockStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const remarks = note || (
      decision === 'APPROVE'
        ? `Collection code unblocked by ${adminUserId}. Existing 4-digit code can now be verified again.`
        : `Unblock request rejected by ${adminUserId}. Collection code remains blocked.`
    );

    // Atomic single-process guard
    const updatedTicket = await Complaint.findOneAndUpdate(
      {
        _id: existing._id,
        requestType: 'LAUNDRY_CODE_UNBLOCK',
        unblockStatus: 'PENDING'
      },
      {
        $set: {
          unblockStatus: nextUnblockStatus,
          status: 'Resolved',
          resolvedAt: now,
          unblockDecisionBy: req.user.id,
          unblockDecisionByUserId: adminUserId,
          unblockDecisionAt: now,
          unblockDecisionNote: remarks,
          resolutionRemarks: remarks
        }
      },
      { new: true }
    );

    if (!updatedTicket) {
      return res.status(409).json({ message: 'This unblock request has already been processed.' });
    }

    if (decision === 'APPROVE') {
      // Unlock existing code & reset failed attempts WITHOUT generating a new code
      await LaundryRequest.findByIdAndUpdate(
        updatedTicket.laundryRequestId,
        {
          $set: {
            collectionCodeLocked: false,
            collectionCodeLockedAt: null,
            collectionFailedAttempts: 0
          },
          $push: {
            collectionVerificationHistory: {
              result: 'UNBLOCKED',
              attemptNumber: 1,
              enteredByAdminId: req.user.id,
              enteredByAdminUserId: adminUserId,
              note: `Approved & unblocked by ${adminUserId}. ${remarks}`,
              timestamp: now
            }
          }
        }
      );

      await Notification.create({
        studentId: updatedTicket.studentId,
        recipientRole: 'student',
        link: '/laundry',
        title: 'Collection Code Unblocked',
        message: `Your unblock request for ${updatedTicket.laundryRequestCode} was APPROVED. You may now use your existing 4-digit collection code.`,
        type: 'success'
      });
    } else {
      await Notification.create({
        studentId: updatedTicket.studentId,
        recipientRole: 'student',
        link: '/support',
        title: 'Code Unblock Request Rejected',
        message: `Your unblock request for ${updatedTicket.laundryRequestCode} was REJECTED. Your collection code remains blocked. ${note ? `Reason: ${note}` : ''}`,
        type: 'warning'
      });
    }

    if (req.io) {
      req.io.emit('complaintsChanged');
      req.io.emit('laundryUpdated', {
        studentId: updatedTicket.studentId,
        requestId: updatedTicket.laundryRequestCode
      });
      req.io.emit('notificationCreated', { studentId: updatedTicket.studentId });
    }

    res.json({
      message:
        decision === 'APPROVE'
          ? `Approved & unblocked collection code for ${updatedTicket.laundryRequestCode}.`
          : `Unblock request for ${updatedTicket.laundryRequestCode} rejected.`,
      complaint: updatedTicket
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin Complaints
exports.getAllComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find()
      .populate('studentId', 'userId name email mobileNumber')
      .sort({ createdAt: -1 })
      .lean();
    res.json(complaints);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateComplaint = async (req, res) => {
  try {
    const { priority, status, resolutionRemarks } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    req.previousState = complaint.toObject();

    if (priority) complaint.priority = priority;
    if (status) {
      complaint.status = status;
      if (status === 'Resolved' && !complaint.resolvedAt) {
        complaint.resolvedAt = new Date();
      }
    }
    if (resolutionRemarks !== undefined) {
      complaint.resolutionRemarks = resolutionRemarks;
    }

    await complaint.save();

    await Notification.create({
      studentId: complaint.studentId,
      title: `Support Ticket ${complaint.status}`,
      message: `Your complaint "${complaint.subject}" is now ${complaint.status}.${complaint.resolutionRemarks ? ` Remarks: ${complaint.resolutionRemarks}` : ''}`,
      type: complaint.status === 'Resolved' ? 'success' : 'info'
    });

    const stu = await User.findById(complaint.studentId).select('name email userId').lean();
    if (stu?.email) {
      sendEmail({
        to: stu.email,
        subject: `HostelEase Support Ticket Update: ${complaint.status}`,
        text: `Hello ${stu.name || stu.userId},\n\nYour complaint "${complaint.subject}" (${complaint.category}) has been updated to: ${complaint.status}.${complaint.resolutionRemarks ? `\nRemarks: ${complaint.resolutionRemarks}` : ''}\n\nHostelEase Administration`
      }).catch(() => {});
    }

    if (req.io) {
      req.io.emit('complaintsChanged');
      req.io.emit('notificationCreated', { studentId: complaint.studentId });
    }

    res.json({ message: 'Complaint updated successfully.', complaint });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Announcements
exports.getAnnouncements = async (req, res) => {
  try {
    const list = await Announcement.find().sort({ publishDate: -1, createdAt: -1 }).lean();
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createAnnouncement = async (req, res) => {
  try {
    const { title, message, category, priority, publishDate } = req.body;
    if (!title || !message) {
      return res.status(400).json({ message: 'Title and message are required.' });
    }

    const announcement = await Announcement.create({
      title: title.trim(),
      message: message.trim(),
      category: category || 'General Notice',
      priority: priority || 'Normal',
      publishDate: publishDate ? new Date(publishDate) : new Date(),
      createdBy: req.user.id
    });

    // Notify all active students
    const students = await User.find({ role: 'student', isActive: { $ne: false } }).select('_id email name userId').lean();
    if (students.length > 0) {
      await Notification.insertMany(
        students.map((st) => ({
          studentId: st._id,
          title: `Hostel Notice: ${announcement.title}`,
          message: announcement.message,
          type: announcement.priority === 'Urgent' ? 'warning' : 'info'
        }))
      );
      if (announcement.priority === 'Urgent' || announcement.priority === 'Important') {
        students.forEach((st) => {
          if (st.email) {
            sendEmail({
              to: st.email,
              subject: `HostelEase Notice (${announcement.priority}): ${announcement.title}`,
              text: `Hello ${st.name || st.userId},\n\n${announcement.message}\n\nHostelEase Administration`
            }).catch(() => {});
          }
        });
      }
    }

    if (req.io) {
      req.io.emit('announcementsChanged');
      req.io.emit('notificationCreated');
    }

    res.status(201).json({ message: 'Announcement published.', announcement });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateAnnouncement = async (req, res) => {
  try {
    const { title, message, category, priority, publishDate } = req.body;
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found.' });
    }

    req.previousState = announcement.toObject();
    if (title) announcement.title = title.trim();
    if (message) announcement.message = message.trim();
    if (category) announcement.category = category;
    if (priority) announcement.priority = priority;
    if (publishDate) announcement.publishDate = new Date(publishDate);

    await announcement.save();
    if (req.io) {
      req.io.emit('announcementsChanged');
    }

    res.json({ message: 'Announcement updated.', announcement });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteAnnouncement = async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found.' });
    }
    req.previousState = announcement.toObject();
    await Announcement.findByIdAndDelete(req.params.id);

    if (req.io) {
      req.io.emit('announcementsChanged');
    }

    res.json({ message: 'Announcement deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

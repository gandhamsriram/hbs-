const Complaint = require('../models/Complaint');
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

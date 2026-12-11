const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../models/User');
const SecurityQuestion = require('../models/SecurityQuestion');
const PasswordResetToken = require('../models/PasswordResetToken');
const SecurityAuditLog = require('../models/SecurityAuditLog');
const Notification = require('../models/Notification');

const STUDENT_ID_REGEX = /^AP\d{11}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const PREDEFINED_QUESTIONS = [
  { key: 'first_school', text: 'What was the name of your first school?' },
  { key: 'favourite_sport_player', text: 'Who was your favourite sports player?' },
  { key: 'favourite_movie', text: 'What is your favourite movie?' },
  { key: 'childhood_nickname', text: 'What was your childhood nickname?' }
];

const NEW_QUESTION_KEYS = new Set(PREDEFINED_QUESTIONS.map((q) => q.key));

const hasValidNewQuestions = (sqDoc) =>
  Boolean(
    sqDoc &&
    Array.isArray(sqDoc.questions) &&
    sqDoc.questions.length === 4 &&
    sqDoc.questions.every((q) => NEW_QUESTION_KEYS.has(q.questionKey))
  );

const normalizeStudentId = (rawId) => {
  if (typeof rawId !== 'string') return '';
  return rawId.trim().replace(/^ap/i, 'AP');
};

const normalizeAnswer = (ans) =>
  String(ans || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8u1q7o6aG2lW6b6xK5y6G5h5K5h5K5';

exports.PREDEFINED_QUESTIONS = PREDEFINED_QUESTIONS;
exports.hasValidNewQuestions = hasValidNewQuestions;

exports.getSecurityQuestionStatus = async (req, res) => {
  try {
    const [user, sqDoc] = await Promise.all([
      User.findById(req.user.id).select('securityQuestionsConfigured mustResetSecurityQuestions'),
      SecurityQuestion.findOne({ studentId: req.user.id }).lean()
    ]);
    if (!user) {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    let configured = Boolean(user.securityQuestionsConfigured && !user.mustResetSecurityQuestions);
    if (configured && !hasValidNewQuestions(sqDoc)) {
      await SecurityQuestion.deleteOne({ studentId: user._id });
      user.securityQuestionsConfigured = false;
      await user.save();
      configured = false;
    }

    res.json({
      configured,
      mustResetSecurityQuestions: Boolean(user.mustResetSecurityQuestions),
      questions: PREDEFINED_QUESTIONS
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.setupOrUpdateSecurityQuestions = async (req, res) => {
  try {
    const { answers, currentPassword } = req.body || {};
    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ message: 'Student account not found.' });
    }

    const isUpdate = Boolean(user.securityQuestionsConfigured && !user.mustResetSecurityQuestions);
    if (isUpdate) {
      if (typeof currentPassword !== 'string' || !currentPassword) {
        return res.status(400).json({ message: 'Current password is required to update security questions.' });
      }
      const pwdMatch = await bcrypt.compare(currentPassword, user.password);
      if (!pwdMatch) {
        return res.status(401).json({ message: 'Current password is incorrect.' });
      }
    }

    if (!answers || typeof answers !== 'object') {
      return res.status(400).json({ message: 'All four security question answers are required.' });
    }

    const prepared = [];
    for (const q of PREDEFINED_QUESTIONS) {
      const rawAns = answers[q.key];
      const normalized = normalizeAnswer(rawAns);
      if (!normalized) {
        return res.status(400).json({ message: 'All four security question answers are mandatory.' });
      }
      const answerHash = await bcrypt.hash(normalized, 10);
      prepared.push({
        questionKey: q.key,
        questionText: q.text,
        answerHash
      });
    }

    await SecurityQuestion.findOneAndUpdate(
      { studentId: user._id },
      {
        $set: {
          questions: prepared,
          failedAttempts: 0,
          lockedUntil: null
        }
      },
      { upsert: true, new: true }
    );

    user.securityQuestionsConfigured = true;
    user.mustResetSecurityQuestions = false;
    await user.save();

    await SecurityAuditLog.create({
      studentId: user._id,
      studentUserId: user.userId,
      action: isUpdate ? 'SECURITY_QUESTIONS_UPDATED' : 'SECURITY_QUESTIONS_CONFIGURED',
      details: isUpdate ? 'Student updated security questions' : 'Student completed initial security questions setup',
      ipAddress: req.ip || ''
    });

    res.json({
      message: 'Your security questions have been saved successfully.',
      securityQuestionsConfigured: true,
      mustResetSecurityQuestions: false
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getForgotPasswordQuestions = async (req, res) => {
  try {
    const normalizedId = normalizeStudentId(req.body?.userId);
    if (!STUDENT_ID_REGEX.test(normalizedId)) {
      return res.status(400).json({ message: 'Enter a valid Student ID (AP followed by 11 digits).' });
    }

    // Do not reveal whether the Student ID exists or whether questions are configured
    res.json({
      questions: PREDEFINED_QUESTIONS,
      message: 'Select any one security question and enter your answer to verify your identity.'
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.verifyForgotPasswordAnswers = async (req, res) => {
  try {
    const { userId, questionKey, answer } = req.body || {};
    const normalizedId = normalizeStudentId(userId);
    if (!STUDENT_ID_REGEX.test(normalizedId)) {
      return res.status(400).json({ message: 'Enter a valid Student ID (AP followed by 11 digits).' });
    }

    if (!questionKey || !NEW_QUESTION_KEYS.has(String(questionKey))) {
      return res.status(400).json({ message: 'Please select a valid security question.' });
    }

    const normalizedAns = normalizeAnswer(answer);
    if (!normalizedAns) {
      return res.status(400).json({ message: 'Please enter your answer for the selected security question.' });
    }

    const user = await User.findOne({ userId: normalizedId, role: 'student' }).lean();
    const sqDoc = user ? await SecurityQuestion.findOne({ studentId: user._id }) : null;

    if (sqDoc?.lockedUntil && new Date(sqDoc.lockedUntil) > new Date()) {
      const remainingMins = Math.ceil((new Date(sqDoc.lockedUntil) - new Date()) / 60000);
      return res.status(429).json({
        message: `Too many failed attempts. Try again in ${remainingMins} minute(s).`
      });
    }

    if (!user || user.isActive === false || !hasValidNewQuestions(sqDoc)) {
      await bcrypt.compare('dummy', DUMMY_BCRYPT_HASH);
      return res.status(401).json({
        message: 'Incorrect security answer. Please try again.'
      });
    }

    const targetQ = sqDoc.questions.find((q) => q.questionKey === String(questionKey));
    const isMatch = targetQ ? await bcrypt.compare(normalizedAns, targetQ.answerHash) : false;

    if (!isMatch) {
      sqDoc.failedAttempts = (sqDoc.failedAttempts || 0) + 1;
      sqDoc.lastAttemptAt = new Date();
      let locked = false;
      if (sqDoc.failedAttempts >= MAX_FAILED_ATTEMPTS) {
        sqDoc.lockedUntil = new Date(Date.now() + LOCK_DURATION_MS);
        locked = true;
      }
      await sqDoc.save();

      await SecurityAuditLog.create({
        studentId: user._id,
        studentUserId: user.userId,
        action: locked ? 'RECOVERY_LOCKED' : 'RECOVERY_ATTEMPT_FAILED',
        details: locked
          ? 'Security question recovery locked for 15 minutes after repeated failed attempts'
          : `Failed security question verification attempt (${sqDoc.failedAttempts}/${MAX_FAILED_ATTEMPTS})`,
        ipAddress: req.ip || ''
      });

      return res.status(locked ? 429 : 401).json({
        message: locked
          ? 'Too many failed attempts. Password recovery is temporarily locked for 15 minutes.'
          : 'Incorrect security answer. Please try again.'
      });
    }

    sqDoc.failedAttempts = 0;
    sqDoc.lockedUntil = null;
    sqDoc.lastAttemptAt = new Date();
    await sqDoc.save();

    await PasswordResetToken.updateMany(
      { studentId: user._id, usedAt: null, isInvalidated: false },
      { $set: { isInvalidated: true } }
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    await PasswordResetToken.create({
      studentId: user._id,
      tokenHash: hashToken(rawToken),
      purpose: 'SECURITY_QUESTION_RESET',
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS)
    });

    await SecurityAuditLog.create({
      studentId: user._id,
      studentUserId: user.userId,
      action: 'RECOVERY_ATTEMPT_SUCCESS',
      details: 'Security questions verified for password reset',
      ipAddress: req.ip || ''
    });

    res.json({
      verified: true,
      resetToken: rawToken,
      expiresInMinutes: 15
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.resetPasswordWithSecurityToken = async (req, res) => {
  try {
    const { userId, resetToken, newPassword, confirmPassword } = req.body || {};
    const normalizedId = normalizeStudentId(userId);

    if (!STUDENT_ID_REGEX.test(normalizedId)) {
      return res.status(400).json({ message: 'Enter a valid Student ID (AP followed by 11 digits).' });
    }
    if (!resetToken || typeof resetToken !== 'string') {
      return res.status(400).json({ message: 'Password reset authorization token is missing.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const user = await User.findOne({ userId: normalizedId, role: 'student' });
    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset request.' });
    }

    const now = new Date();
    const tokenDoc = await PasswordResetToken.findOneAndUpdate(
      {
        studentId: user._id,
        tokenHash: hashToken(resetToken),
        purpose: 'SECURITY_QUESTION_RESET',
        usedAt: null,
        isInvalidated: false,
        expiresAt: { $gt: now }
      },
      { $set: { usedAt: now, isInvalidated: true } },
      { new: true }
    );

    if (!tokenDoc) {
      return res.status(400).json({ message: 'Reset session is invalid or has expired. Please verify your security questions again.' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await Promise.all([
      SecurityAuditLog.create({
        studentId: user._id,
        studentUserId: user.userId,
        action: 'PASSWORD_RESET_COMPLETED',
        details: 'Student reset password via security questions',
        ipAddress: req.ip || ''
      }),
      Notification.create({
        studentId: user._id,
        recipientRole: 'student',
        title: 'Password Reset Successful',
        message: 'Your account password was reset using security question verification.',
        type: 'success'
      })
    ]);

    res.json({
      message: 'Your password has been reset successfully. Please log in using your new password.'
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

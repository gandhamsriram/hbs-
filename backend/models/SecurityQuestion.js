const mongoose = require('mongoose');

const questionAnswerSchema = new mongoose.Schema({
  questionKey: { type: String, required: true },
  questionText: { type: String, required: true },
  answerHash: { type: String, required: true }
}, { _id: false });

const securityQuestionSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  questions: {
    type: [questionAnswerSchema],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length === 4,
      message: 'Exactly four security questions are required.'
    }
  },
  failedAttempts: { type: Number, default: 0 },
  lockedUntil: { type: Date, default: null },
  lastAttemptAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('SecurityQuestion', securityQuestionSchema);

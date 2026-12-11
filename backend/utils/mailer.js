const nodemailer = require('nodemailer');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin.hostelease@gmail.com';

let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  const user = process.env.SMTP_USER || ADMIN_EMAIL;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: { user, pass }
  });
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  if (!to) return { skipped: true, reason: 'No recipient email' };
  const client = getTransporter();
  if (!client) {
    console.log(`[Email Skipped - SMTP_PASS not configured] To: ${to} | Subject: ${subject}`);
    return { skipped: true, reason: 'SMTP credentials not configured' };
  }

  try {
    const info = await client.sendMail({
      from: `HostelEase <${process.env.SMTP_USER || ADMIN_EMAIL}>`,
      replyTo: ADMIN_EMAIL,
      to,
      subject,
      text,
      html
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Email Error] To: ${to} | Subject: ${subject}:`, err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = { sendEmail, ADMIN_EMAIL };

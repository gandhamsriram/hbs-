import api from '../services/api';

async function triggerPdfDownload(urlPath, filename) {
  const response = await api.get(urlPath, { responseType: 'blob' });
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

export async function downloadReceiptPdf(bookingId, rollNumber) {
  const safeRoll = String(rollNumber || 'STUDENT').replace(/[^A-Za-z0-9_-]/g, '');
  await triggerPdfDownload(`/student/bookings/${bookingId}/receipt`, `HostelEase_Payment_Receipt_${safeRoll}.pdf`);
}

export async function downloadRefundReceiptPdf(bookingId, rollNumber) {
  const safeRoll = String(rollNumber || 'STUDENT').replace(/[^A-Za-z0-9_-]/g, '');
  await triggerPdfDownload(`/student/bookings/${bookingId}/refund-receipt`, `HostelEase_Refund_Receipt_${safeRoll}.pdf`);
}

// server/services/emailService.js
import nodemailer from 'nodemailer';

// Create transporter (configure with your email service)
const transporter = nodemailer.createTransport({
  service: 'Gmail', // or use SMTP settings
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Test the transporter connection
transporter.verify(function(error, success) {
  if (error) {
    console.log('❌ Email transporter error:', error);
  } else {
    console.log('✅ Email server is ready to send messages');
  }
});

export const sendMedicationReminderEmail = async (email, medication, timeStr) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'noreply@emergylink.in',
      to: email,
      subject: `💊 Medication Reminder: ${medication.name}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1CA6D3;">Time to take your medication!</h2>
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
            <p><strong>Medication:</strong> ${medication.name}</p>
            <p><strong>Dosage:</strong> ${medication.dosage}</p>
            <p><strong>Time:</strong> ${timeStr}</p>
            <p><strong>Frequency:</strong> ${medication.frequency}</p>
            ${medication.notes ? `<p><strong>Notes:</strong> ${medication.notes}</p>` : ''}
          </div>
          <br>
          <p style="color: #666; font-size: 14px;">
            This is an automated reminder from EmergyLink.<br>
            If you have already taken your medication, please ignore this message.
          </p>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`📧 Email sent to ${email}: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('❌ Email sending error:', error);
    return false;
  }
};

// Fallback function for testing
export const sendTestEmail = async (email, subject, message) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: subject,
      text: message
    };

    await transporter.sendMail(mailOptions);
    console.log(`📧 Test email sent to ${email}`);
    return true;
  } catch (error) {
    console.error('❌ Test email error:', error);
    return false;
  }
};

export default sendMedicationReminderEmail;
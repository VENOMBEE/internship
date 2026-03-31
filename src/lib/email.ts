// import nodemailer from 'nodemailer';

let nodemailer: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  nodemailer = require('nodemailer');
} catch (error) {
  console.warn('nodemailer module not found. Email functionality will be disabled.');
}

// SMTP configuration - supports Hostinger, Gmail, and other providers
const transporter = nodemailer ? nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: parseInt(process.env.SMTP_PORT || '587') === 465, // true for 465, false for 587
  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASSWORD,
  },
  tls: {
    rejectUnauthorized: false, // Helps with self-signed certificates
    ciphers: 'SSLv3'
  },
  connectionTimeout: 30000, // 30 seconds to connect
  greetingTimeout: 30000,   // 30 seconds for greeting
  socketTimeout: 60000,     // 60 seconds for socket
  pool: false               // Disable pooling for more reliable single sends
}) : null;

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

/**
 * Send an email using Gmail SMTP
 */
export async function sendEmail({ to, subject, html }: EmailOptions): Promise<boolean> {
  try {
    // If SMTP is not configured or nodemailer is missing, log to console (development mode)
    if (!transporter || !process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
      console.log('========== EMAIL (SMTP not configured) ==========');
      console.log('To:', to);
      console.log('Subject:', subject);
      console.log('Content: [HIDDEN IN PRODUCTION] - Configure SMTP to send emails');
      console.log('=================================================');
      return true;
    }

    await transporter.sendMail({
      from: `"Sarkari Parcha" <${process.env.SMTP_EMAIL}>`,
      to,
      subject,
      html,
    });

    console.log(`Email sent successfully to ${to}`);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
}

/**
 * Send OTP email for password reset
 */
export async function sendPasswordResetOTP(email: string, otp: string): Promise<boolean> {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px; }
        .container { max-width: 500px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #2563eb, #10b981); color: white; padding: 30px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; }
        .content { padding: 30px; }
        .otp-box { background: #f0f9ff; border: 2px dashed #2563eb; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; }
        .otp-code { font-size: 36px; font-weight: bold; color: #2563eb; letter-spacing: 8px; font-family: monospace; }
        .warning { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 20px 0; font-size: 14px; color: #92400e; }
        .footer { background: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #6b7280; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🔐 Password Reset</h1>
        </div>
        <div class="content">
          <p>Hi there,</p>
          <p>You requested to reset your password for your Sarkari Parcha account. Use the OTP below to verify your identity:</p>
          
          <div class="otp-box">
            <div class="otp-code">${otp}</div>
          </div>
          
          <div class="warning">
            ⚠️ This OTP expires in <strong>10 minutes</strong>. Do not share it with anyone.
          </div>
          
          <p>If you didn't request this, please ignore this email or contact support if you're concerned.</p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} Sarkari Parcha. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject: '🔐 Password Reset OTP - Sarkari Parcha',
    html,
  });
}

/**
 * Generate a 6-digit OTP
 */
export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

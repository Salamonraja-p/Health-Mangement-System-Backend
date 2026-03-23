// server.js
import express from "express";
import https from "https";
import fs from "fs";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import "./config/db.js";

// Import routes
import authRoutes from "./routes/auth.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import healthRoutes from "./routes/health.routes.js";
import medicationRoutes from "./routes/medications.routes.js";
import notificationRoutes from "./routes/notifications.routes.js";
import pushRoutes from './routes/push.routes.js';
import aiRoutes from "./routes/ai.routes.js";
import doctorProfileRoutes from "./routes/doctorProfile.routes.js";
import qrRoutes from "./routes/qr.routes.js";
import doctorSessionRoutes from "./routes/doctorSession.routes.js";
import patientDataRoutes from "./routes/patientData.routes.js";
import { startMedicationReminderJob } from "./jobs/medicationReminder.job.js";
import authMiddleware from "./middleware/auth.js";
// Load environment variables
// Add this to server.js after your imports
const cleanupInvalidAccessLogs = async () => {
  try {
    console.log("🧹 Cleaning up invalid access logs...");
    
    // Fix patient profiles with invalid accessLogs
    const patientResult = await Profile.updateMany(
      { 
        $or: [
          { accessLogs: { $exists: false } },
          { accessLogs: { $type: 'string' } },
          { accessLogs: { $elemMatch: { $type: 'string' } } }
        ]
      },
      { 
        $set: { accessLogs: [] } 
      }
    );
    
    console.log(`✅ Fixed ${patientResult.modifiedCount} patient profiles`);
    
    // Fix doctor profiles with invalid accessLogs  
    const doctorResult = await Profile.updateMany(
      { 
        isDoctor: true,
        $or: [
          { accessLogs: { $exists: false } },
          { accessLogs: { $type: 'string' } },
          { accessLogs: { $elemMatch: { $type: 'string' } } }
        ]
      },
      { 
        $set: { accessLogs: [] } 
      }
    );
    
    console.log(`✅ Fixed ${doctorResult.modifiedCount} doctor profiles`);
  } catch (err) {
    console.error("❌ Cleanup error:", err);
  }
};

// Call this function when server starts
cleanupInvalidAccessLogs();
dotenv.config();

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get allowed origins from environment or use defaults
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',') 
  : [
      "https://localhost:5173",
      "https://127.0.0.1:5173",
      "https://192.168.1.103:5173",
      "https://192.168.144.7:5173",
      "https://192.168.206.7:5173",
      "https://192.168.208.7:5173",
      "https://emergylink.local:5173"
    ];

// ✅ Enhanced CORS Configuration
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('CORS blocked for origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Origin', 'Accept']
}));

// Handle preflight requests
app.options('*', cors());

// ✅ Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ✅ Health Check Endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "healthy ✅",
    service: "EmergyLink API",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// ✅ Connection Test Endpoint (for mobile debugging)
app.get("/api/test-connection", (req, res) => {
  console.log("✅ Connection test from:", req.headers.origin || 'unknown origin');
  console.log("✅ User agent:", req.headers['user-agent']);
  
  res.json({
    success: true,
    message: "Server connection successful!",
    clientIP: req.ip,
    timestamp: new Date().toISOString(),
    server: "EmergyLink API Server"
  });
});

// ✅ ADD TO server.js - DEBUG ROUTES FOR QR TESTING
app.get("/api/debug-sessions", async (req, res) => {
  try {
    const sessions = await DoctorSession.find({})
      .populate("doctorId", "email fullName")
      .populate("patientId", "email fullName")
      .sort({ createdAt: -1 })
      .limit(10);
    
    console.log("🔍 All sessions:", sessions.length);
    
    res.json({
      success: true,
      sessions: sessions.map(s => ({
        id: s._id,
        qrCode: s.qrCode,
        status: s.status,
        doctor: s.doctorId?.email,
        patient: s.patientId?.email,
        purpose: s.purpose,
        expiresAt: s.expiresAt,
        createdAt: s.createdAt
      }))
    });
  } catch (err) {
    console.error("Debug sessions error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/debug-create-session", authMiddleware, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const qrCode = crypto.randomBytes(20).toString("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    
    const session = await DoctorSession.create({
      doctorId,
      qrCode,
      expiresAt,
      purpose: "Debug Session",
      status: "pending"
    });
    
    res.json({
      success: true,
      qrCode: session.qrCode,
      sessionId: session._id,
      expiresAt: session.expiresAt
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
// ✅ API Routes
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/medications", medicationRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/doctor-profile", doctorProfileRoutes);
app.use("/api/qr", qrRoutes);
app.use("/api/doctor-session", doctorSessionRoutes);
app.use("/api/patient-data", patientDataRoutes);

// ✅ OCR Test Route
app.get("/api/test-ocr", async (req, res) => {
  try {
    const Tesseract = await import('tesseract.js');
    console.log("✅ Tesseract.js imported successfully");
    res.json({ success: true, message: "Tesseract.js is working!" });
  } catch (error) {
    console.error("❌ Tesseract import error:", error);
    res.status(500).json({ 
      success: false, 
      message: "Tesseract.js failed to import", 
      error: error.message 
    });
  }
});

// ✅ 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    timestamp: new Date().toISOString()
  });
});

// ✅ Global Error Handler
app.use((err, req, res, next) => {
  console.error("🔥 Server Error:", err.stack);
  
  // Handle CORS errors
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({
      success: false,
      message: "CORS policy: Request not allowed",
      allowedOrigins: allowedOrigins
    });
  }
  
  res.status(500).json({ 
    success: false, 
    message: "Internal Server Error",
    error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// ✅ HTTPS Server Setup
const PORT = process.env.PORT || 5000;

// In server.js - FIND and REPLACE the SSL certificate loading part:

try {
  // Simple certificate loading
  const sslKey = fs.readFileSync(path.join(__dirname, "certs", "key2.pem"));
const sslCert = fs.readFileSync(path.join(__dirname, "certs", "cert2.pem"));

  console.log('✅ SSL certificates loaded successfully');
  console.log('🔐 Using universal local network certificate');

  // Create HTTPS server
  const server = https.createServer({ 
    key: sslKey, 
    cert: sslCert 
  }, app);

  // Start server on all network interfaces
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 EmergyLink HTTPS Server running on port ${PORT}`);
    console.log(`📍 Local access: https://localhost:${PORT}`);
    console.log(`📱 Network access: https://192.168.208.7:${PORT}`);
    console.log(`📱 Mobile access: https://192.168.208.7:${PORT}`);
    console.log(`✅ Health check: https://localhost:${PORT}/health`);
    console.log(`\n🌐 Allowed CORS origins:`, allowedOrigins);
    
    // Start background jobs
    startMedicationReminderJob();
    console.log("✅ Medication reminder job initialized");
  });

  // Handle server errors
  server.on('error', (error) => {
    console.error('❌ Server error:', error);
    if (error.code === 'EADDRINUSE') {
      console.log(`Port ${PORT} is already in use. Try a different port.`);
    }
  });

} catch (error) {
  console.error('❌ Failed to start server:', error);
  if (error.code === 'ENOENT') {
    console.log('SSL certificates not found in certs/ folder.');
  }
  process.exit(1);
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down server gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Received SIGTERM. Shutting down...');
  process.exit(0);
});

export default app;
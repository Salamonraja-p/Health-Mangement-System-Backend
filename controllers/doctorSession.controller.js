// doctorSession.controller.js - PERMANENT DATA STORAGE VERSION
import DoctorSession from "../models/DoctorSession.js";
import User from "../models/User.js";
import Profile from "../models/Profile.js";
import crypto from "crypto";

// Generate a QR code for doctor with purpose - 15 MINUTES ACCESS BUT PERMANENT STORAGE
// In doctorSession.controller.js - FIXED generateQR function
export const generateQR = async (req, res) => {
  try {
    const { purpose } = req.body;
    const doctorId = req.user.id;
    
    console.log("🎯 GENERATE QR CONTROLLER CALLED");
    console.log("👤 Doctor ID:", doctorId);
    console.log("📝 Purpose:", purpose);
    
    // Check if there's already an active session - FIXED: Only check active, not pending
    const existingActiveSession = await DoctorSession.findOne({
      doctorId,
      status: "active",
      expiresAt: { $gt: new Date() }
    });
    
    if (existingActiveSession) {
      console.log("⚠️ Active session exists, returning existing QR");
      return res.json({
        success: true,
        data: {
          qrCode: existingActiveSession.qrCode,
          sessionId: existingActiveSession._id,
          purpose: existingActiveSession.purpose
        }
      });
    }
    
    // Check for pending sessions that haven't expired
    const existingPendingSession = await DoctorSession.findOne({
      doctorId,
      status: "pending", 
      expiresAt: { $gt: new Date() }
    });
    
    if (existingPendingSession) {
      console.log("🔄 Pending session exists, returning existing QR");
      return res.json({
        success: true,
        data: {
          qrCode: existingPendingSession.qrCode,
          sessionId: existingPendingSession._id,
          purpose: existingPendingSession.purpose
        }
      });
    }
    
    // Generate unique QR code
    const qrCode = crypto.randomBytes(20).toString("hex");
    
    // Create session that expires in 15 minutes
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    
    console.log("🆕 Creating new session with QR:", qrCode);
    console.log("⏰ Expires at:", expiresAt);
    
    const session = await DoctorSession.create({
      doctorId,
      qrCode,
      expiresAt,
      purpose: purpose || "Consultation",
      status: "pending" // Explicitly set as pending
    });
    
    console.log("✅ New session created:", session._id);
    
    res.json({
      success: true,
      data: {
        qrCode: session.qrCode,
        sessionId: session._id,
        purpose: session.purpose,
        expiresAt: session.expiresAt
      }
    });
  } catch (err) {
    console.error("❌ Generate QR error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to generate QR code: " + err.message
    });
  }
};

// Patient scans QR code - STORES PATIENT DATA PERMANENTLY
// In doctorSession.controller.js - FIXED scanQR function
// In doctorSession.controller.js - FIXED scanQR function
export const scanQR = async (req, res) => {
  try {
    const { qrCode } = req.body;
    const patientId = req.user.id;
    
    console.log("🎯 SCAN QR CONTROLLER CALLED");
    console.log("📱 QR Code:", qrCode);
    console.log("👤 Patient ID:", patientId);
    
     // Find the session - UPDATED: Populate both User and DoctorProfile
    const session = await DoctorSession.findOne({ 
      qrCode, 
      status: "pending"
    }).populate({
      path: "doctorId",
      select: "fullName email",
      populate: {
        path: "doctorProfile",
        model: "DoctorProfile",
        select: "fullName specialization hospitalClinic address qualifications"
      }
    });
    
    console.log("🔍 Found session:", session);
    
    if (!session) {
      console.log("❌ No pending session found for QR:", qrCode);
      return res.status(404).json({
        success: false,
        message: "Invalid or expired QR code"
      });
    }
    
    // Check if session has expired
    if (session.expiresAt < new Date()) {
      console.log("❌ Session expired:", session.expiresAt);
      session.status = "expired";
      await session.save();
      return res.status(404).json({
        success: false,
        message: "QR code has expired"
      });
    }
    
    // Check if this patient already scanned this QR
    if (session.patientId && session.patientId.toString() === patientId.toString()) {
      console.log("⚠️ Patient already scanned this QR");
      return res.json({
        success: true,
        data: session,
        message: "Session already active"
      });
    }
    
    // Get patient profile data
    const patientProfile = await Profile.findOne({ userId: patientId });
    const patientUser = await User.findById(patientId);
    
    console.log("📋 Patient profile found:", !!patientProfile);
    console.log("📋 Patient user found:", !!patientUser);
    
    // Store patient data permanently in session
    const patientData = {
      fullName: patientProfile?.fullName || patientUser?.fullName || "Unknown Patient",
      email: patientUser?.email || "No email",
      phone: patientProfile?.phone || "No phone",
      dateOfBirth: patientProfile?.dateOfBirth || null,
      gender: patientProfile?.gender || "Not specified",
      bloodGroup: patientProfile?.bloodGroup || "Not specified",
      allergies: patientProfile?.allergies || [],
      chronicConditions: patientProfile?.chronicConditions || [],
      emergencyContacts: patientProfile?.emergencyContacts || [],
      address: patientProfile?.address || "No address"
    };
    
    console.log("💾 Storing patient data");
    
    // Update session with patient info
    session.patientId = patientId;
    session.patientData = patientData;
    session.status = "active";
    session.startTime = new Date();
    
    await session.save();
    
    console.log("✅ Session updated successfully");
    
    // FIXED: Add to patient's access logs - WITH PROPER VALIDATION
    if (patientProfile) {
      try {
        // FIX: Ensure accessLogs is a valid array
        if (!Array.isArray(patientProfile.accessLogs)) {
          patientProfile.accessLogs = [];
        } else {
          // Remove any invalid entries (empty strings, etc.)
          patientProfile.accessLogs = patientProfile.accessLogs.filter(log => 
            log && typeof log === 'object' && log.action
          );
        }
        
        // Add new log entry
        patientProfile.accessLogs.push({
          action: "QR_SCAN",
          timestamp: new Date(),
          doctor: session.doctorId.fullName,
          purpose: session.purpose,
          details: "Granted temporary access to medical records"
        });
        
        await patientProfile.save();
        console.log("✅ Patient access log saved");
      } catch (profileErr) {
        console.error("❌ Error saving patient access log:", profileErr);
        // Don't fail the whole request if access log fails
      }
    }
    
    // FIXED: Add to doctor's access logs - WITH PROPER VALIDATION
    const doctorProfile = await Profile.findOne({ userId: session.doctorId });
    if (doctorProfile) {
      try {
        // FIX: Ensure accessLogs is a valid array
        if (!Array.isArray(doctorProfile.accessLogs)) {
          doctorProfile.accessLogs = [];
        } else {
          // Remove any invalid entries
          doctorProfile.accessLogs = doctorProfile.accessLogs.filter(log => 
            log && typeof log === 'object' && log.action
          );
        }
        
        doctorProfile.accessLogs.push({
          action: "QR_SCAN",
          timestamp: new Date(),
          patient: patientData.fullName,
          purpose: session.purpose,
          details: "Accessed patient medical records"
        });
        
        await doctorProfile.save();
        console.log("✅ Doctor access log saved");
      } catch (doctorErr) {
        console.error("❌ Error saving doctor access log:", doctorErr);
        // Don't fail the whole request if access log fails
      }
    }
    
    // Populate for response
   await session.populate({
      path: "doctorId",
      select: "fullName email",
      populate: {
        path: "doctorProfile", 
        model: "DoctorProfile",
        select: "fullName specialization hospitalClinic address qualifications"
      }
    });
    
    console.log("🎉 QR Scan completed successfully!");
    console.log("👨‍⚕️ Doctor data:", session.doctorId);
    res.json({
      success: true,
      data: session,
      message: "QR code scanned successfully"
    });
  } catch (err) {
    console.error("❌ Scan QR error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to scan QR code: " + err.message
    });
  }
};

// Get session by ID - CHECK IF SESSION IS ACTIVE (15 minutes) BUT KEEP DATA
export const getSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    
        const session = await DoctorSession.findById(sessionId)
      .populate({
        path: "doctorId",
        select: "fullName email",
        populate: {
          path: "doctorProfile",
          model: "DoctorProfile", 
          select: "fullName specialization hospitalClinic address qualifications experience"
        }
      })
      .populate("patientId", "fullName email phone");

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found"
      });
    }
    
    // Check if session is still active (within 15 minutes)
    const now = new Date();
    const isActive = session.status === "active" && session.expiresAt > now;
    
    res.json({
      success: true,
      data: session,
      isActive: isActive // Frontend can use this to check if access is allowed
    });
  } catch (err) {
    console.error("Get session error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get session"
    });
  }
};

// Add session notes with comprehensive data - STORES PERMANENTLY
// In doctorSession.controller.js - FIXED addSessionNotes function
// In doctorSession.controller.js - FIXED addSessionNotes function
export const addSessionNotes = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { 
      notes, 
      diagnosis, 
      visitReason,
      recommendations, 
      followUpRequired, 
      followUpDate,
      symptoms,
      vitalSigns
    } = req.body;
    const doctorId = req.user.id;
    
    console.log("📝 Add Session Notes Called:", sessionId);
    console.log("📋 Notes data:", { notes, diagnosis, visitReason });

    // Find the session
    const session = await DoctorSession.findById(sessionId);
    
    if (!session) {
      console.log("❌ Session not found:", sessionId);
      return res.status(404).json({
        success: false,
        message: "Session not found"
      });
    }

    // Verify the doctor owns this session
    if (session.doctorId.toString() !== doctorId.toString()) {
      console.log("❌ Doctor doesn't own this session");
      return res.status(403).json({
        success: false,
        message: "You are not authorized to add notes to this session"
      });
    }

    // Update session with comprehensive data
    if (notes !== undefined) session.notes = notes;
    if (diagnosis !== undefined) session.diagnosis = diagnosis;
    
    // ✅ FIXED: Handle visitType with proper validation for current enum
    if (visitReason !== undefined) {
      const validVisitTypes = [
        "Routine Checkup", "Follow-up", "Emergency", 
        "Vaccination", "Test Results", "Prescription", "Other"
      ];
      
      // Map "Consultation" to "Routine Checkup" since it's not in enum
      const mappedReason = visitReason === "Consultation" ? "Routine Checkup" : visitReason;
      
      if (validVisitTypes.includes(mappedReason)) {
        session.visitType = mappedReason;
      } else {
        // Use session purpose or default if invalid
        session.visitType = session.purpose === "Consultation" ? "Routine Checkup" : (session.purpose || "Routine Checkup");
        console.warn("⚠️ Invalid visitReason, using default:", visitReason);
      }
    }
    
    // Handle recommendations array safely
    if (recommendations !== undefined) {
      session.recommendations = Array.isArray(recommendations) ? recommendations : 
                               (recommendations ? [recommendations] : []);
    }
    
    if (followUpRequired !== undefined) session.followUpRequired = followUpRequired;
    if (followUpDate !== undefined) session.followUpDate = followUpDate;
    
    // Handle symptoms array safely
    if (symptoms !== undefined) {
      session.symptoms = Array.isArray(symptoms) ? symptoms : 
                        (symptoms ? [symptoms] : []);
    }
    
    // Parse vital signs safely
    if (vitalSigns) {
      try {
        if (typeof vitalSigns === 'string') {
          session.vitalSigns = JSON.parse(vitalSigns);
        } else {
          session.vitalSigns = vitalSigns;
        }
      } catch (e) {
        console.warn("Failed to parse vital signs:", e);
        session.vitalSigns = {};
      }
    }

    // Initialize accessLogs if it doesn't exist
    if (!session.accessLogs) {
      session.accessLogs = [];
    }

    // Add log entry
    session.accessLogs.push({
      action: "ADD_NOTES",
      timestamp: new Date(),
      details: "Added comprehensive session notes and diagnosis"
    });

    await session.save();
    
    console.log("✅ Session notes saved successfully");

    res.json({
      success: true,
      data: session,
      message: "Session notes and diagnosis added successfully"
    });
  } catch (err) {
    console.error("❌ Add session notes error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to add session notes: " + err.message
    });
  }
};

// End session manually - BUT KEEP DATA PERMANENTLY
export const endSession = async (req, res) => {
  try {
    const { sessionId } = req.body;
    const doctorId = req.user.id;
    
    const session = await DoctorSession.findOne({
      _id: sessionId,
      doctorId
    });
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found"
      });
    }
    
    // Update status but KEEP ALL DATA
    session.status = "ended";
    session.endTime = new Date();
    
    // Log the action
    session.accessLogs = session.accessLogs || [];
    session.accessLogs.push({
      action: "END_SESSION",
      timestamp: new Date(),
      details: "Session ended by doctor"
    });
    
    await session.save();
    
    res.json({
      success: true,
      message: "Session ended successfully",
      data: session
    });
  } catch (err) {
    console.error("End session error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to end session"
    });
  }
};

// Auto-expire sessions that passed 15 minutes - BUT KEEP DATA
export const expireOldSessions = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const now = new Date();
    
    // Find and expire sessions that passed their expiry time but are still active
    // BUT DON'T DELETE THEM - just update status to keep data
    const result = await DoctorSession.updateMany(
      {
        doctorId,
        status: "active",
        expiresAt: { $lte: now }
      },
      {
        $set: {
          status: "expired",
          endTime: now
        },
        $push: {
          accessLogs: {
            action: "AUTO_EXPIRE",
            timestamp: now,
            details: "Session automatically expired after 15 minutes"
          }
        }
      }
    );
    
    res.json({
      success: true,
      message: `Expired ${result.modifiedCount} sessions (data preserved)`,
      expiredCount: result.modifiedCount
    });
  } catch (err) {
    console.error("Expire sessions error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to expire sessions"
    });
  }
};

// Get doctor's session history - RETURNS ALL HISTORICAL DATA PERMANENTLY STORED
export const getSessionHistory = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { page = 1, limit = 100 } = req.query;
    
    // Get ALL sessions with patients (historical data) - INCLUDES EXPIRED AND ENDED
    const sessions = await DoctorSession.find({ 
      doctorId,
      patientId: { $exists: true, $ne: null } // Only sessions that had patients
    })
      .populate("patientId", "fullName email phone")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await DoctorSession.countDocuments({ 
      doctorId,
      patientId: { $exists: true, $ne: null }
    });
    
    res.json({
      success: true,
      data: sessions,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      totalSessions: total
    });
  } catch (err) {
    console.error("Get session history error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get session history"
    });
  }
};

// Get specific patient's session history with this doctor - PERMANENT DATA
export const getPatientSessions = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { patientId } = req.params;
    
    const sessions = await DoctorSession.find({
      doctorId,
      patientId
    })
    .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      data: sessions,
      totalSessions: sessions.length
    });
  } catch (err) {
    console.error("Get patient sessions error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get patient sessions"
    });
  }
};

// Get active sessions for doctor
export const getActiveSessions = async (req, res) => {
  try {
    const doctorId = req.user.id;
    
    const activeSessions = await DoctorSession.find({
      doctorId,
      status: "active",
      expiresAt: { $gt: new Date() }
    })
    .populate("patientId", "fullName email phone")
    .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      data: activeSessions,
      totalActive: activeSessions.length
    });
  } catch (err) {
    console.error("Get active sessions error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get active sessions"
    });
  }
};

// Bulk expire sessions for all doctors (admin function)
export const bulkExpireSessions = async (req, res) => {
  try {
    const now = new Date();
    
    // Expire all active sessions that have passed their expiry time
    const result = await DoctorSession.updateMany(
      {
        status: "active",
        expiresAt: { $lte: now }
      },
      {
        $set: {
          status: "expired",
          endTime: now
        },
        $push: {
          accessLogs: {
            action: "BULK_EXPIRE",
            timestamp: now,
            details: "Session expired in bulk cleanup"
          }
        }
      }
    );
    
    res.json({
      success: true,
      message: `Bulk expired ${result.modifiedCount} sessions (data preserved)`,
      expiredCount: result.modifiedCount
    });
  } catch (err) {
    console.error("Bulk expire sessions error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to bulk expire sessions"
    });
  }
};
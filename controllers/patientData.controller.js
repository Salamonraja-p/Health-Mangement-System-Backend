// controllers/patientData.controller.js
import HealthRecord from "../models/HealthRecord.js";
import Medication from "../models/Medication.js";
import Profile from "../models/Profile.js";
import DoctorSession from "../models/DoctorSession.js";

// Get patient health records (for doctors)
export const getPatientHealthRecords = async (req, res) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;
    
    // Verify active session
    const activeSession = await DoctorSession.findOne({
      doctorId,
      patientId,
      status: "active",
      expiresAt: { $gt: new Date() }
    });
    
    if (!activeSession) {
      return res.status(403).json({
        success: false,
        message: "No active session with this patient"
      });
    }
    
    // Get health records
    const records = await HealthRecord.find({ userId: patientId })
      .sort({ date: -1 });
    
    res.json({
      success: true,
      data: records
    });
  } catch (err) {
    console.error("Get patient health records error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get patient health records"
    });
  }
};

// Get patient medications (for doctors)
export const getPatientMedications = async (req, res) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;
    
    // Verify active session
    const activeSession = await DoctorSession.findOne({
      doctorId,
      patientId,
      status: "active",
      expiresAt: { $gt: new Date() }
    });
    
    if (!activeSession) {
      return res.status(403).json({
        success: false,
        message: "No active session with this patient"
      });
    }
    
    // Get medications
    const medications = await Medication.find({ userId: patientId })
      .sort({ startDate: -1 });
    
    res.json({
      success: true,
      data: medications
    });
  } catch (err) {
    console.error("Get patient medications error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get patient medications"
    });
  }
};

// Get patient profile (for doctors)
export const getPatientProfile = async (req, res) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;
    
    // Verify active session
    const activeSession = await DoctorSession.findOne({
      doctorId,
      patientId,
      status: "active",
      expiresAt: { $gt: new Date() }
    });
    
    if (!activeSession) {
      return res.status(403).json({
        success: false,
        message: "No active session with this patient"
      });
    }
    
    // Get profile
    const profile = await Profile.findOne({ userId: patientId });
    
    res.json({
      success: true,
      data: profile
    });
  } catch (err) {
    console.error("Get patient profile error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to get patient profile"
    });
  }
};

// Add health record for patient (by doctor) - FIXED
export const addPatientHealthRecord = async (req, res) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;
    
    // Verify active session
    const activeSession = await DoctorSession.findOne({
      doctorId,
      patientId,
      status: "active",
      expiresAt: { $gt: new Date() }
    });
    
    if (!activeSession) {
      return res.status(403).json({
        success: false,
        message: "No active session with this patient"
      });
    }
    
    // Extract data from request body
    const { title, type, date, doctor, notes, documentType } = req.body;
    
    // Create health record data
    const healthRecordData = {
      userId: patientId,
      addedBy: doctorId,
      title,
      type: type || "general",
      date: date ? new Date(date) : new Date(),
      doctor,
      notes,
      documentType: documentType || "general"
    };
    
    // Add file URL if file was uploaded
    if (req.file) {
      healthRecordData.fileUrl = `/uploads/health/${req.file.filename}`;
    }
    
    const record = await HealthRecord.create(healthRecordData);
    
    res.json({
      success: true,
      data: record,
      message: "Health record added successfully"
    });
  } catch (err) {
    console.error("Add patient health record error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to add health record"
    });
  }
};

// Add medication for patient (by doctor) - FIXED
export const addPatientMedication = async (req, res) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;
    
    // Verify active session
    const activeSession = await DoctorSession.findOne({
      doctorId,
      patientId,
      status: "active",
      expiresAt: { $gt: new Date() }
    });
    
    if (!activeSession) {
      return res.status(403).json({
        success: false,
        message: "No active session with this patient"
      });
    }
    
    const { name, dosage, frequency, startDate, endDate, times, notes } = req.body;
    
    // Parse times array if it's a string
    let timesArray = [];
    if (times) {
      if (typeof times === 'string') {
        try {
          timesArray = JSON.parse(times);
        } catch (e) {
          timesArray = times.split(',').map(t => t.trim());
        }
      } else if (Array.isArray(times)) {
        timesArray = times;
      }
    }
    
    const medicationData = {
      userId: patientId,
      addedBy: doctorId,
      name,
      dosage,
      frequency: frequency || "Once daily",
      times: timesArray,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      notes
    };
    
    const medication = await Medication.create(medicationData);
    
    res.json({
      success: true,
      data: medication,
      message: "Medication added successfully"
    });
  } catch (err) {
    console.error("Add patient medication error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to add medication"
    });
  }
};
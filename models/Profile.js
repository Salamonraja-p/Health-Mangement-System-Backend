// models/Profile.js
import mongoose from "mongoose";

// Emergency Contact Schema
const emergencyContactSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  relationship: { type: String },
});

// Access Log Schema
const accessLogSchema = new mongoose.Schema({
  action: { 
    type: String, 
    required: true,
    enum: ["QR_SCAN", "VIEW_HEALTH_RECORDS", "VIEW_MEDICATIONS", "VIEW_PROFILE", "ADD_HEALTH_RECORD", "ADD_MEDICATION", "SESSION_START", "SESSION_END"]
  },
  timestamp: { 
    type: Date, 
    default: Date.now 
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },
  doctorName: { 
    type: String 
  },
  purpose: { 
    type: String 
  },
  details: { 
    type: String 
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "DoctorSession"
  }
});

// Profile Schema
const profileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Basic Info
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },

    // Personal Details
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ["Male", "Female", "Other", "Prefer not to say"] },
    bloodGroup: { 
      type: String, 
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown", null],
      default: null 
    },
    height: { type: Number }, // in cm
    weight: { type: Number }, // in kg

    // Address
    address: { type: String },
    city: { type: String },
    state: { type: String },
    pincode: { type: String },
    country: { type: String, default: "India" },

    // Parent/Guardian (for minors)
    parentName: { type: String },
    parentPhone: { type: String },
    parentRelationship: { type: String },
    
    // Authorized Emergency Access Contact
authorizedEmail: { 
  type: String, 
  match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"] 
},


    // Emergency Contacts
    emergencyContacts: { type: [emergencyContactSchema], default: [] },

    // Medical Info
    allergies: { type: [String], default: [] },
    currentMedications: { type: [String], default: [] },
    chronicConditions: { type: [String], default: [] },
    pastSurgeries: { type: [String], default: [] },
    medicalHistory: { type: String },

    // Insurance
    insuranceProvider: { type: String },
    policyNumber: { type: String },
    insuranceValidUntil: { type: Date },

    // Profile Image
    profileImage: { type: String }, // stores file path/URL

    // Access Logs for tracking doctor sessions
    accessLogs: { type: [accessLogSchema], default: [] },

    // Doctor-specific fields (if this profile belongs to a doctor)
    isDoctor: { type: Boolean, default: false },
    doctorInfo: {
      specialization: { type: String },
      licenseNumber: { type: String },
      hospitalClinic: { type: String },
      yearsOfExperience: { type: Number },
      qualifications: { type: [String], default: [] },
      availableForConsultation: { type: Boolean, default: false }
    }
  },
  { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Virtual for age calculation
profileSchema.virtual('age').get(function() {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
});

// Virtual for BMI calculation
profileSchema.virtual('bmi').get(function() {
  if (!this.height || !this.weight) return null;
  // Convert height from cm to meters
  const heightInMeters = this.height / 100;
  return (this.weight / (heightInMeters * heightInMeters)).toFixed(1);
});

// Index for better query performance
profileSchema.index({ userId: 1 });
profileSchema.index({ email: 1 });
profileSchema.index({ phone: 1 });
profileSchema.index({ isDoctor: 1 });
profileSchema.index({ "doctorInfo.specialization": 1 });

// Method to add access log
profileSchema.methods.addAccessLog = function(logData) {
  this.accessLogs.push(logData);
  // Keep only the last 100 logs to prevent excessive growth
  if (this.accessLogs.length > 100) {
    this.accessLogs = this.accessLogs.slice(-100);
  }
  return this.save();
};

// Method to get recent access logs
profileSchema.methods.getRecentAccessLogs = function(limit = 10) {
  return this.accessLogs
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, limit);
};

// Static method to find patients by doctor access
profileSchema.statics.findByDoctorAccess = function(doctorId) {
  return this.find({
    "accessLogs.doctorId": doctorId
  }).select("fullName email phone dateOfBlood gender accessLogs");
};

export default mongoose.model("Profile", profileSchema);
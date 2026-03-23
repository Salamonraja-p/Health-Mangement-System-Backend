// server/models/DoctorProfile.js
import mongoose from "mongoose";

const doctorProfileSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    fullName: { 
      type: String, 
      required: true,
      trim: true 
    },
    email: { 
      type: String, 
      required: true,
      lowercase: true,
      trim: true 
    },
    phone: { 
      type: String, 
      required: true 
    },
    specialization: { 
      type: String, 
      required: true,
      trim: true 
    },
    qualifications: { 
      type: String, 
      required: true,
      trim: true 
    },
    experience: { 
      type: Number 
    },
    hospitalClinic: { 
      type: String, 
      required: true,
      trim: true 
    },
    address: { 
      type: String,
      trim: true 
    },
    city: { 
      type: String,
      trim: true 
    },
    state: { 
      type: String,
      trim: true 
    },
    pincode: { 
      type: String,
      trim: true 
    },
    profileImage: { 
      type: String 
    },
  },
  { timestamps: true }
);

export default mongoose.model("DoctorProfile", doctorProfileSchema);
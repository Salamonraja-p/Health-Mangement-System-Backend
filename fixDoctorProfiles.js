// server/fixDoctorProfiles.js - CREATE AND RUN THIS ONCE
import mongoose from "mongoose";
import User from "./models/User.js";
import DoctorProfile from "./models/DoctorProfile.js";
import "./config/db.js";

const fixDoctorProfiles = async () => {
  try {
    console.log("🔗 Fixing doctor profile links...");
    
    // Find all doctor profiles
    const doctorProfiles = await DoctorProfile.find({});
    
    console.log(`📋 Found ${doctorProfiles.length} doctor profiles`);
    
    let fixedCount = 0;
    
    for (const profile of doctorProfiles) {
      // Link each doctor profile to its user
      const result = await User.findByIdAndUpdate(
        profile.doctorId,
        { doctorProfile: profile._id },
        { new: true }
      );
      
      if (result) {
        fixedCount++;
        console.log(`✅ Linked: ${profile.fullName} (${profile.doctorId})`);
      }
    }
    
    console.log(`🎉 Fixed ${fixedCount} doctor profile links!`);
    process.exit(0);
  } catch (err) {
    console.error("❌ Fix failed:", err);
    process.exit(1);
  }
};

fixDoctorProfiles();
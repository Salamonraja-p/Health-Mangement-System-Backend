// server/controllers/doctorProfile.controller.js
import DoctorProfile from "../models/DoctorProfile.js";
import fs from "fs";
import path from "path";
import User from "../models/User.js"; 
// Save or update doctor profile
export const saveDoctorProfile = async (req, res) => {
  try {
    if (req.fileValidationError) {
      return res.status(400).json({
        success: false,
        message: req.fileValidationError
      });
    }

    const doctorId = req.user.id;
    let profileData = { ...req.body };

       // Handle uploaded profile image
    if (req.file) {
      // Delete old profile image if it exists
      const existingProfile = await DoctorProfile.findOne({ doctorId });
      if (existingProfile && existingProfile.profileImage) {
        const oldImagePath = path.join("uploads", "doctors", existingProfile.profileImage);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      
      profileData.profileImage = req.file.filename;
    }

    // Update existing profile or create new
      let profile = await DoctorProfile.findOne({ doctorId });
    
    if (profile) {
      profile = await DoctorProfile.findOneAndUpdate(
        { doctorId },
        { $set: profileData },
        { new: true, runValidators: true }
      );
    } else {
      profile = await DoctorProfile.create({ doctorId, ...profileData });
    }

    // ✅ ADD THIS CRITICAL STEP: Link DoctorProfile to User
    await User.findByIdAndUpdate(doctorId, {
      doctorProfile: profile._id
    });

    console.log("✅ Doctor profile linked to user:", doctorId);

   return res.json({
      success: true,
      message: "Doctor profile saved successfully",
      profile,
    });

  } catch (err) {
    console.error("Save doctor profile error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Server error while saving doctor profile",
      error: err.message,
    });
  }
};

// Get doctor profile
export const getDoctorProfile = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const profile = await DoctorProfile.findOne({ doctorId });
    
    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        message: "Doctor profile not found" 
      });
    }

    return res.json({ 
      success: true, 
      profile 
    });

  } catch (err) {
    console.error("Get doctor profile error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Server error while fetching doctor profile" 
    });
  }
};

// Delete doctor profile image
export const deleteDoctorProfileImage = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const profile = await DoctorProfile.findOne({ doctorId });
    
    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        message: "Doctor profile not found" 
      });
    }

    // Delete the image file
    if (profile.profileImage) {
      const imagePath = path.join("uploads", "doctors", profile.profileImage);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    // Remove profile image reference
    profile.profileImage = undefined;
    await profile.save();

    return res.json({
      success: true,
      message: "Doctor profile image deleted successfully",
      profile,
    });

  } catch (err) {
    console.error("Delete doctor profile image error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Server error while deleting doctor profile image" 
    });
  }
};
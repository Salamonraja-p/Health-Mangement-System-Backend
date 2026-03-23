// server/controllers/profile.controller.js
import Profile from "../models/Profile.js";
import fs from "fs";
import path from "path";

// ================= SAVE OR UPDATE PROFILE =================
export const saveProfile = async (req, res) => {
  try {
    // Check for multer errors first
    if (req.fileValidationError) {
      return res.status(400).json({
        success: false,
        message: req.fileValidationError
      });
    }

    console.log("Decoded user in saveProfile:", req.user);
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: "User ID missing from token" 
      });
    }

    let profileData = { ...req.body };

    // 🔹 Parse emergencyContacts if it comes as JSON string
    if (profileData.emergencyContacts) {
      try {
        if (typeof profileData.emergencyContacts === "string") {
          profileData.emergencyContacts = JSON.parse(profileData.emergencyContacts);
        }
      } catch (e) {
        console.error("⚠️ Error parsing emergencyContacts:", e.message);
      }
    }

    // 🔹 Normalize gender
    if (profileData.gender) {
      const g = profileData.gender.toLowerCase();
      if (["male", "female", "other"].includes(g)) {
        profileData.gender = g.charAt(0).toUpperCase() + g.slice(1);
      }
    }

    // 🔹 Handle uploaded profile image
    if (req.file) {
      // Delete old profile image if it exists
      const existingProfile = await Profile.findOne({ userId });
      if (existingProfile && existingProfile.profileImage) {
        const oldImagePath = path.join("uploads", "profiles", existingProfile.profileImage);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      
      profileData.profileImage = req.file.filename;
    }

    // 🔹 Update existing profile or create new
    let profile = await Profile.findOne({ userId });
    
    if (profile) {
      profile = await Profile.findOneAndUpdate(
        { userId },
        { $set: profileData },
        { new: true, runValidators: true }
      );
    } else {
      profile = await Profile.create({ userId, ...profileData });
    }

    return res.json({
      success: true,
      message: "Profile saved successfully",
      profile,
    });

  } catch (err) {
    console.error("🔥 Save profile error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Server error while saving profile",
      error: err.message,
    });
  }
};

// ================= GET LOGGED-IN PROFILE =================
export const getProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: "User ID missing from token" 
      });
    }

    const profile = await Profile.findOne({ userId });
    
    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        message: "Profile not found" 
      });
    }

    return res.json({ 
      success: true, 
      profile 
    });

  } catch (err) {
    console.error("🔥 Get profile error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Server error while fetching profile" 
    });
  }
};

// ================= DELETE PROFILE IMAGE =================
export const deleteProfileImage = async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: "User ID missing from token" 
      });
    }

    const profile = await Profile.findOne({ userId });
    
    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        message: "Profile not found" 
      });
    }

    // Delete the image file
    if (profile.profileImage) {
      const imagePath = path.join("uploads", "profiles", profile.profileImage);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    // Remove profile image reference
    profile.profileImage = undefined;
    await profile.save();

    return res.json({
      success: true,
      message: "Profile image deleted successfully",
      profile,
    });

  } catch (err) {
    console.error("🔥 Delete profile image error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Server error while deleting profile image" 
    });
  }
};
// Get any profile by user ID
export const getProfileById = async (req, res) => {
  try {
    const userId = req.params.id;

    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: "User ID parameter is required" 
      });
    }

    const profile = await Profile.findOne({ userId });

    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        message: "Profile not found" 
      });
    }

    return res.json({ 
      success: true, 
      data: profile 
    });

  } catch (err) {
    console.error("🔥 Get profile by ID error:", err);
    return res.status(500).json({ 
      success: false, 
      message: "Server error while fetching profile by ID" 
    });
  }
};

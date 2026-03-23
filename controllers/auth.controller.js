// authMiddleware.controller.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import User from "../models/User.js";
import Profile from "../models/Profile.js";
import DoctorProfile from "../models/DoctorProfile.js";
import sendEmail from "../utils/email.js";

// Helpers
const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1d" });

/* ===================== AUTHENTICATION SECTION ===================== */

// ============ REGISTER (USER OR DOCTOR) ============
export const register = async (req, res) => {
  try {
    const { email, phone, password, role } = req.body;

    // Validate input
    if (!email || !phone || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Email, phone, password, and role are required",
      });
    }

    // Validate role
    if (!["user", "doctor"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be either 'user' or 'doctor'",
      });
    }

    // Check if user already exists
    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({
        success: false,
        message: "Email already exists",
      });
    }

    // Hash password
    const hashed = await bcrypt.hash(password, 10);
    
    // Create user
    const user = await User.create({
      email,
      phone,
      password: hashed,
      role,
    });

    // Send welcome email
    await sendEmail(
      email,
      `Welcome to EmergyLink 🎉`,
      `<h2>Hi ${email.split("@")[0]},</h2>
       <p>Your EmergyLink ${role} account was created successfully.</p>
       <p>Login anytime at <b>${process.env.CLIENT_URL}</b>.</p>
       <p>— Team EmergyLink</p>`
    );

    // Generate token
    const token = signToken({
      id: user._id,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });

    res.status(201).json({
      success: true,
      message: `${role} registered successfully`,
      token,
      data: {
        id: user._id,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during registration",
    });
  }
};

// ============ LOGIN (USER OR DOCTOR) ============
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // Check if profile exists based on role
    let hasProfile = false;
    if (user.role === "doctor") {
      const doctorProfile = await DoctorProfile.findOne({ doctorId: user._id });
      hasProfile = !!doctorProfile;
    } else {
      const userProfile = await Profile.findOne({ userId: user._id });
      hasProfile = !!userProfile;
    }

    // Generate token
    const token = signToken({
      id: user._id,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });

    res.json({
      success: true,
      message: "Login successful",
      token,
      data: {
        id: user._id,
        email: user.email,
        phone: user.phone,
        role: user.role,
        qrId: user.qrId,
        hasProfile: hasProfile,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during login",
    });
  }
};

/* ===================== PASSWORD RESET (SHARED) ===================== */

export const forgotPassword = async (req, res) => {
  try {
    const { email, role } = req.body;

    // Validate input
    if (!email || !role) {
      return res.status(400).json({
        success: false,
        message: "Email and role are required",
      });
    }

    // Validate role
    if (!["user", "doctor"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be either 'user' or 'doctor'",
      });
    }

    // Find user
    const user = await User.findOne({ email, role });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: `${role} not found with this email`,
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpiry = Date.now() + 15 * 60 * 1000; // 15 minutes

    // Save reset token to user
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = new Date(resetTokenExpiry);
    await user.save();

    // Create reset link
    const resetLink = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}&role=${role}`;

    // Send reset email
    await sendEmail(
      email,
      "Reset your EmergyLink password",
      `<h2>Password Reset Request</h2>
       <p>You requested to reset your password. Click the link below to proceed:</p>
       <p><a href="${resetLink}" style="display:inline-block;padding:10px 20px;background-color:#1CA6D3;color:white;text-decoration:none;border-radius:5px;">Reset Password</a></p>
       <p>This link will expire in 15 minutes.</p>
       <p>If you didn't request this, please ignore this email.</p>`
    );

    res.json({
      success: true,
      message: "Password reset email sent successfully",
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during password reset request",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password, role } = req.body;

    // Validate input
    if (!token || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Token, password, and role are required",
      });
    }

    // Validate role
    if (!["user", "doctor"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be either 'user' or 'doctor'",
      });
    }

    // Find user with valid reset token
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
      role: role,
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token",
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user password and clear reset token
    user.password = hashedPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Send confirmation email
    await sendEmail(
      user.email,
      "Your EmergyLink password has been reset",
      `<h2>Password Reset Successful</h2>
       <p>Your password has been successfully reset.</p>
       <p>If you did not perform this action, please contact support immediately.</p>`
    );

    res.json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during password reset",
    });
  }
};

/* ===================== VERIFY TOKEN ===================== */

export const verifyToken = async (req, res) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access denied. No token provided.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Find user to ensure they still exist
    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Token is no longer valid",
      });
    }

    res.json({
      success: true,
      message: "Token is valid",
      data: {
        id: user._id,
        email: user.email,
        phone: user.phone,
        role: user.role,
        qrId: user.qrId,
        profileImage: user.profileImage,
      },
    });
  } catch (err) {
    console.error("Verify token error:", err);
    
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }
    
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired",
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Server error during token verification",
    });
  }
};

/* ===================== CHANGE PASSWORD ===================== */

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Validate input
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    user.password = hashedNewPassword;
    await user.save();

    // Send notification email
    await sendEmail(
      user.email,
      "Your EmergyLink password has been changed",
      `<h2>Password Changed</h2>
       <p>Your password has been successfully changed.</p>
       <p>If you did not make this change, please contact support immediately.</p>`
    );

    res.json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during password change",
    });
  }
};
/* ===================== GET USER BY ID ===================== */
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select(
      "-password -resetPasswordToken -resetPasswordExpires"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      user,
    });
  } catch (err) {
    console.error("Get user by id error:", err);
    res.status(500).json({
      success: false,
      message: "Server error while fetching user",
    });
  }
};

// controllers/qr.controller.js
import User from "../models/User.js";
import Profile from "../models/Profile.js";
import Medication from "../models/Medication.js";
import HealthRecord from "../models/HealthRecord.js";
import AccessRequest from "../models/AccessRequest.js";
import mongoose from "mongoose";
import sendEmail from "../utils/email.js";

// ✅ Get QR info - ALWAYS returns basic info first, full data only after approval
export const getQRInfo = async (req, res) => {
  try {
    const { qrId } = req.params;
    const { requestId } = req.query;

    // Find user with this QR ID
    const user = await User.findOne({ qrId }).select("email phone role profileImage qrId");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Invalid or expired QR code",
      });
    }

    const profile = await Profile.findOne({ userId: user._id });
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    // If requestId is provided, check if it's approved
    let approved = false;
    let accessRequest = null;
    
    if (requestId) {
      accessRequest = await AccessRequest.findOne({
        _id: requestId,
        qrId,
        status: "approved",
        expiresAt: { $gte: new Date() },
      });
      approved = !!accessRequest;
    }

    if (approved && accessRequest) {
      // ✅ FULL DATA - User has approved access
      
      // Calculate age
      let age = null;
      if (profile.dateOfBirth) {
        const dob = new Date(profile.dateOfBirth);
        const today = new Date();
        age = today.getFullYear() - dob.getFullYear();
        if (today.getMonth() < dob.getMonth() || 
            (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) {
          age--;
        }
      }

      // Get active medications
      const activeMeds = await Medication.find({
        userId: user._id,
        active: true,
        startDate: { $lte: new Date() },
        $or: [
          { endDate: { $gte: new Date() } },
          { endDate: null }
        ]
      }).select("name dosage frequency");

      // Get recent health records (last 10) - FIXED: Include fileUrl
      const healthRecords = await HealthRecord.find({
        userId: user._id
      })
      .sort({ date: -1 })
      .limit(10)
      .select("title date type doctor notes documentType fileUrl"); // ADDED fileUrl here

      // Construct proper file URLs for health records
      const backendUrl = process.env.VITE_API_URL || 'https://192.168.144.7:5000';
      const recordsWithUrls = healthRecords.map(record => {
        let fileUrl = null;
        if (record.fileUrl) {
          // Construct proper URL
          fileUrl = record.fileUrl.startsWith('http') 
            ? record.fileUrl 
            : `${backendUrl}${record.fileUrl}`;
        }
        
        return {
          ...record.toObject(),
          fileUrl
        };
      });

      return res.json({
        success: true,
        data: {
          name: profile.fullName || user.email.split("@")[0],
          email: user.email,
          phone: user.phone,
          profileImage: profile.profileImage, // Use profile's profileImage, not user's
          bloodGroup: profile.bloodGroup || null,
          allergies: profile.allergies?.length > 0 ? profile.allergies : "None reported",
          chronicConditions: profile.chronicConditions?.length > 0 ? profile.chronicConditions : "None reported",
          age,
          medications: activeMeds.map(med => ({
            name: med.name,
            dosage: med.dosage,
            frequency: med.frequency
          })),
          emergencyContacts: profile.emergencyContacts || [],
          healthRecords: recordsWithUrls // Use the updated records with proper URLs
        },
        access: "full",
        approvedBy: accessRequest.approvedBy,
        approvedAt: accessRequest.approvedAt
      });
    } else {
      // ✅ BASIC DATA - Just show that this is an emergency QR
      return res.json({
        success: true,
        data: {
          message: "Emergency Medical QR Code",
          description: "Scan this QR to access emergency medical information",
          requiresApproval: true
        },
        access: "basic"
      });
    }
  } catch (err) {
    console.error("QR get error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Request Access (scanner enters name & phone)
export const requestAccess = async (req, res) => {
  try {
    const { qrId } = req.params;
    const { name, phoneNumber } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ 
        success: false, 
        message: "Please enter your name" 
      });
    }

    if (!phoneNumber || !/^[6-9]\d{9}$/.test(phoneNumber)) {
      return res.status(400).json({ 
        success: false, 
        message: "Please enter a valid 10-digit Indian mobile number" 
      });
    }

    const user = await User.findOne({ qrId });
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: "Invalid QR code" 
      });
    }

    const profile = await Profile.findOne({ userId: user._id });
    if (!profile) {
      return res.status(404).json({ 
        success: false, 
        message: "Profile not found" 
      });
    }

    // Use authorizedEmail from profile
    if (!profile.authorizedEmail) {
      return res.status(400).json({ 
        success: false, 
        message: "No authorized contact configured for this QR" 
      });
    }

    // Create new access request
    const accessRequest = await AccessRequest.create({
      qrId,
      requesterName: name.trim(),
      requesterPhone: phoneNumber,
      authorizedEmail: profile.authorizedEmail,
    });

    // ✅ FIX: Use your existing VITE_API_URL or fallback
    const backendUrl = process.env.VITE_API_URL || 'https://192.168.144.7:5000';
    const approveUrl = `${backendUrl}/api/qr/approve/${accessRequest._id}`;

    console.log("📧 Sending approval email to:", profile.authorizedEmail);
    console.log("🔗 Approval URL:", approveUrl);

    // Send email to authorized contact
    const emailContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1CA6D3;">🚨 Emergency Medical Access Request</h2>
        
        <p>Someone is requesting emergency access to <strong>${profile.fullName || user.email}</strong>'s medical information.</p>
        
        <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Requester Name:</strong> ${name}</p>
          <p><strong>Requester Phone:</strong> ${phoneNumber}</p>
          <p><strong>Request Time:</strong> ${new Date().toLocaleString()}</p>
          <p><strong>Patient:</strong> ${profile.fullName}</p>
        </div>

        <p>If you recognize this request and want to grant temporary access to medical details, click the button below:</p>
        
        <div style="text-align: center; margin: 25px 0;">
          <a href="${approveUrl}" 
             style="background: #1DA96C; color: white; padding: 12px 30px; 
                    border-radius: 8px; text-decoration: none; font-weight: bold;
                    display: inline-block;">
            ✅ Approve Access
          </a>
        </div>

        <p style="color: #666; font-size: 14px;">
          <strong>Note:</strong> This approval will grant access for 30 minutes only. 
          The requester will see complete medical information including allergies, medications, conditions, and emergency contacts.
        </p>
        <p style="color: #666; font-size: 14px;">
          <strong>Important:</strong> This link will take you to a confirmation page. You don't need to login or navigate anywhere else.
        </p>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 25px 0;">
        
        <p style="color: #777; font-size: 12px;">
          EmergyLink – Secure Health Record Access<br>
          If this wasn't you, please ignore this email.
        </p>
      </div>
    `;

    await sendEmail(
      profile.authorizedEmail,
      "Emergency Medical Access Request - Action Required",
      emailContent
    );

    res.json({
      success: true,
      message: "Access request sent to authorized contact",
      requestId: accessRequest._id
    });

  } catch (err) {
    console.error("QR request access error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ✅ Approve Access (authorized person clicks link from email)
export const approveAccess = async (req, res) => {
  try {
    const { requestId } = req.params;
    const accessRequest = await AccessRequest.findById(requestId);
    
    if (!accessRequest) {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Access Request Not Found - EmergyLink</title>
            <style>
                body { font-family: Arial, sans-serif; text-align: center; padding: 50px 20px; background: #f8fafc; }
                .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
                .error { color: #dc2626; }
                .success { color: #16a34a; }
            </style>
        </head>
        <body>
            <div class="container">
                <h2 class="error">❌ Invalid Request</h2>
                <p>This approval link is invalid or has expired.</p>
                <p>Please contact the person who sent you this link.</p>
            </div>
        </body>
        </html>
      `);
    }

    // Check expiration
    if (new Date() > accessRequest.expiresAt) {
      accessRequest.status = "expired";
      await accessRequest.save();
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Link Expired - EmergyLink</title>
            <style>
                body { font-family: Arial, sans-serif; text-align: center; padding: 50px 20px; background: #f8fafc; }
                .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
                .error { color: #dc2626; }
                .success { color: #16a34a; }
            </style>
        </head>
        <body>
            <div class="container">
                <h2 class="error">⏰ Link Expired</h2>
                <p>This approval link has expired (10-minute limit).</p>
                <p>The person will need to request access again.</p>
            </div>
        </body>
        </html>
      `);
    }

    // Check if already approved
    if (accessRequest.status === "approved") {
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Already Approved - EmergyLink</title>
            <style>
                body { font-family: Arial, sans-serif; text-align: center; padding: 50px 20px; background: #f8fafc; }
                .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
                .error { color: #dc2626; }
                .success { color: #16a34a; }
            </style>
        </head>
        <body>
            <div class="container">
                <h2 class="success">✅ Already Approved</h2>
                <p>This request was already approved at ${accessRequest.approvedAt?.toLocaleString() || 'earlier'}.</p>
                <p><strong>${accessRequest.requesterName}</strong> can view the medical information.</p>
            </div>
        </body>
        </html>
      `);
    }

    // ✅ APPROVE ACCESS
    accessRequest.status = "approved";
    accessRequest.approvedBy = "Authorized Contact";
    accessRequest.approvedAt = new Date();
    // Extend expiry after approval
    accessRequest.expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await accessRequest.save();

    console.log("✅ Access approved for request:", requestId);
    console.log("👤 Approved for:", accessRequest.requesterName);
    console.log("⏰ Valid until:", accessRequest.expiresAt.toLocaleString());

    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
          <title>Access Approved - EmergyLink</title>
          <style>
              body { 
                  font-family: Arial, sans-serif; 
                  text-align: center; 
                  padding: 50px 20px; 
                  background: linear-gradient(135deg, #f0f9ff 0%, #f0fdf4 100%);
                  margin: 0;
              }
              .container { 
                  max-width: 500px; 
                  margin: 0 auto; 
                  background: white; 
                  padding: 40px; 
                  border-radius: 16px; 
                  box-shadow: 0 10px 25px rgba(0,0,0,0.1);
                  border: 1px solid #e2e8f0;
              }
              .success { color: #16a34a; }
              .info-box { 
                  background: #f0fdf4; 
                  padding: 20px; 
                  border-radius: 8px; 
                  border: 1px solid #bbf7d0;
                  margin: 25px 0;
                  text-align: left;
              }
              .approval-details {
                  background: #f8fafc;
                  padding: 15px;
                  border-radius: 8px;
                  margin: 20px 0;
                  text-align: left;
              }
          </style>
      </head>
      <body>
          <div class="container">
              <h1 class="success">✅ Access Approved Successfully!</h1>
              
              <div class="info-box">
                  <p><strong>${accessRequest.requesterName}</strong> can now view the emergency medical information.</p>
                  <p style="color: #666; margin-top: 10px;">
                      This approval is valid for 30 minutes.<br>
                      You can safely close this window.
                  </p>
              </div>
              
              <div class="approval-details">
                  <h3>Approval Details:</h3>
                  <p><strong>Approved for:</strong> ${accessRequest.requesterName}</p>
                  <p><strong>Phone:</strong> ${accessRequest.requesterPhone}</p>
                  <p><strong>Approved at:</strong> ${new Date().toLocaleString()}</p>
                  <p><strong>Valid until:</strong> ${accessRequest.expiresAt.toLocaleString()}</p>
              </div>
              
              <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                  EmergyLink – Secure Health Record Access<br>
                  Thank you for helping in this emergency situation.
              </p>
          </div>
      </body>
      </html>
    `);

  } catch (err) {
    console.error("QR approve access error:", err);
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
      <head>
          <title>Server Error - EmergyLink</title>
          <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 50px 20px; background: #f8fafc; }
              .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
              .error { color: #dc2626; }
          </style>
      </head>
      <body>
          <div class="container">
              <h2 class="error">⚠️ Server Error</h2>
              <p>We encountered an error while processing your approval.</p>
              <p>Please try again later or contact support.</p>
          </div>
      </body>
      </html>
    `);
  }
};

// ✅ Regenerate QR
export const regenerateQR = async (req, res) => {
  try {
    const { userId } = req.params;
    const newQrId = new mongoose.Types.ObjectId().toString();
    
    const user = await User.findByIdAndUpdate(
      userId,
      { qrId: newQrId },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: "User not found" 
      });
    }

    res.json({ 
      success: true, 
      qrId: user.qrId,
      message: "QR code regenerated successfully"
    });
  } catch (err) {
    console.error("QR regenerate error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
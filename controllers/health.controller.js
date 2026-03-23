// controllers/health.controller.js
import mongoose from "mongoose";
import HealthRecord from "../models/HealthRecord.js";
import fs from "fs";
import path from "path";

// ===== Create Record =====
export const addRecord = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(400).json({ success: false, message: "User ID missing" });

    let recordData = { 
      ...req.body, 
      userId,
      documentType: req.body.documentType || "unknown"
    };

    // Handle file upload
    if (req.file) {
      recordData.fileUrl = `/uploads/health/${req.file.filename}`;
    }

    // Handle date conversion
    if (req.body.date) {
      recordData.date = new Date(req.body.date);
    }

    const record = await HealthRecord.create(recordData);

    return res.json({ 
      success: true, 
      message: "Record added successfully", 
      record 
    });
  } catch (err) {
    console.error("🔥 Add record error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while adding record",
      error: err.message 
    });
  }
};

// ===== Get Records =====
export const getRecords = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { type, documentType, search } = req.query;
    
    let query = { userId };
    
    // Add filters if provided
    if (type && type !== 'all') {
      query.type = type;
    }
    
    if (documentType && documentType !== 'all') {
      query.documentType = documentType;
    }
    
    // Add search functionality
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { doctor: { $regex: search, $options: 'i' } },
        { notes: { $regex: search, $options: 'i' } }
      ];
    }

    const records = await HealthRecord.find(query).sort({ date: -1 });
    
    res.json({ 
      success: true, 
      records,
      total: records.length
    });
  } catch (err) {
    console.error("🔥 Get records error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while fetching records" 
    });
  }
};

// ===== Get Single Record =====
export const getRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const record = await HealthRecord.findOne({ _id: id, userId });

    if (!record) {
      return res.status(404).json({ 
        success: false, 
        message: "Record not found" 
      });
    }

    res.json({ 
      success: true, 
      record 
    });
  } catch (err) {
    console.error("🔥 Get record error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while fetching record" 
    });
  }
};

// ===== Update Record =====
export const updateRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    let updateData = { 
      ...req.body,
      documentType: req.body.documentType || "unknown"
    };

    // Handle date conversion
    if (req.body.date) {
      updateData.date = new Date(req.body.date);
    }

    // Handle file upload
    if (req.file) {
      updateData.fileUrl = `/uploads/health/${req.file.filename}`;
      
      // Delete old file if it exists
      const oldRecord = await HealthRecord.findById(id);
      if (oldRecord && oldRecord.fileUrl) {
        const oldFilePath = path.join("uploads", "health", path.basename(oldRecord.fileUrl));
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }
    }

    const record = await HealthRecord.findOneAndUpdate(
      { _id: id, userId },
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!record) {
      return res.status(404).json({ 
        success: false, 
        message: "Record not found" 
      });
    }

    res.json({ 
      success: true, 
      message: "Record updated successfully", 
      record 
    });
  } catch (err) {
    console.error("🔥 Update record error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while updating record",
      error: err.message 
    });
  }
};

// ===== Delete Record =====
export const deleteRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const record = await HealthRecord.findOne({ _id: id, userId });

    if (!record) {
      return res.status(404).json({ 
        success: false, 
        message: "Record not found" 
      });
    }

    // Delete file if exists
    if (record.fileUrl) {
      const filePath = path.join("uploads", "health", path.basename(record.fileUrl));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await HealthRecord.findByIdAndDelete(id);

    res.json({ 
      success: true, 
      message: "Record deleted successfully" 
    });
  } catch (err) {
    console.error("🔥 Delete record error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while deleting record" 
    });
  }
};

// ===== Get Record Statistics =====
export const getStats = async (req, res) => {
  try {
    const userId = req.user?.id;

    // Convert userId to ObjectId
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const stats = await HealthRecord.aggregate([
      { $match: { userId: userObjectId } },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          byType: {
            $push: {
              type: "$type",
              documentType: "$documentType"
            }
          }
        }
      },
      {
        $project: {
          totalRecords: 1,
          typeCounts: {
            $arrayToObject: {
              $map: {
                input: ["general", "lab", "imaging", "prescription"],
                as: "t",
                in: {
                  k: "$$t",
                  v: {
                    $size: {
                      $filter: {
                        input: "$byType",
                        as: "item",
                        cond: { $eq: ["$$item.type", "$$t"] }
                      }
                    }
                  }
                }
              }
            }
          },
          documentTypeCounts: {
            $arrayToObject: {
              $map: {
                input: ["prescription", "blood_test", "scan_report", "ecg", "blood_pressure", "general"],
                as: "dt",
                in: {
                  k: "$$dt",
                  v: {
                    $size: {
                      $filter: {
                        input: "$byType",
                        as: "item",
                        cond: { $eq: ["$$item.documentType", "$$dt"] }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    ]);

    res.json({ 
      success: true, 
      stats: stats[0] || { totalRecords: 0, typeCounts: {}, documentTypeCounts: {} }
    });
  } catch (err) {
    console.error("🔥 Get stats error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while fetching statistics",
      error: err.message 
    });
  }
};

// ===== Get Records with OCR Data =====
// controllers/health.controller.js - Add this function
export const getRecordsWithOCR = async (req, res) => {
  try {
    const userId = req.user?.id;
    
    const records = await HealthRecord.find({ 
      userId, 
      $or: [
        { "ocrData": { $exists: true, $ne: null } },
        { "documentType": { $in: ["blood_test", "prescription", "scan_report", "ecg", "blood_pressure"] } }
      ]
    }).sort({ date: -1 });

    res.json({ 
      success: true, 
      records,
      total: records.length
    });
  } catch (err) {
    console.error("🔥 Get records with OCR error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while fetching records with OCR data" 
    });
  }
};
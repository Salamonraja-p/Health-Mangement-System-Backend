// server/controllers/medications.controller.js
import Medication from "../models/Medication.js";

export const getMedications = async (req, res) => {
  try {
    const meds = await Medication.find({ userId: req.user.id })
      .sort({ startDate: -1, createdAt: -1 });
    
    res.json({ success: true, medications: meds });
  } catch (err) {
    console.error("Get medications error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const addMedication = async (req, res) => {
  try {
    const { name, dosage, frequency, times, startDate, endDate, notes, active } = req.body;
    
    // Validate required fields
    if (!name || !dosage || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: name, dosage, startDate, endDate"
      });
    }
    
    // Validate dates
    if (new Date(startDate) > new Date(endDate)) {
      return res.status(400).json({
        success: false,
        message: "End date must be after start date"
      });
    }
    
    // Validate times
    if (!times || times.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one reminder time is required"
      });
    }
    
    const medication = await Medication.create({
      userId: req.user.id,
      name: name.trim(),
      dosage: dosage.trim(),
      frequency: frequency || "Once daily",
      times: times,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      notes: notes ? notes.trim() : "",
      active: active !== undefined ? active : true,
      completed: new Date() > new Date(endDate)
    });
    
    res.json({ success: true, medication });
  } catch (err) {
    console.error("Add medication error:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};

export const updateMedication = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Validate dates if both are provided
    if (updates.startDate && updates.endDate) {
      if (new Date(updates.startDate) > new Date(updates.endDate)) {
        return res.status(400).json({
          success: false,
          message: "End date must be after start date"
        });
      }
    }
    
    const medication = await Medication.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { $set: updates },
      { new: true, runValidators: true }
    );
    
    if (!medication) {
      return res.status(404).json({ success: false, message: "Medication not found" });
    }
    
    res.json({ success: true, medication });
  } catch (err) {
    console.error("Update medication error:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};

export const deleteMedication = async (req, res) => {
  try {
    const { id } = req.params;
    const medication = await Medication.findOneAndDelete({ _id: id, userId: req.user.id });
    
    if (!medication) {
      return res.status(404).json({ success: false, message: "Medication not found" });
    }
    
    res.json({ success: true, message: "Medication deleted successfully" });
  } catch (err) {
    console.error("Delete medication error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
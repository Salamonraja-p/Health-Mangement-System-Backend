// server/jobs/medicationReminder.job.js
import cron from "node-cron";
import moment from "moment-timezone";
import Medication from "../models/Medication.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { sendPushNotification } from "../services/pushService.js";
import { sendMedicationReminderEmail } from "../services/emailService.js";

export const startMedicationReminderJob = () => {
  console.log("⏰ Starting medication reminder job...");

  cron.schedule("* * * * *", async () => {
    try {
      const now = moment().tz("Asia/Kolkata");
      const nowTime = now.format("HH:mm");
      const todayStart = now.clone().startOf("day").toDate();
      const todayEnd = now.clone().endOf("day").toDate();

      console.log(`⏰ Running medication check at ${now.format("YYYY-MM-DD HH:mm")}`);

      // Find active medications
      const medications = await Medication.find({
        active: true,
        startDate: { $lte: todayEnd },
        endDate: { $gte: todayStart },
      }).populate("userId", "email notificationPreferences pushSubscriptions");

      console.log(`📋 Found ${medications.length} active medications`);

      for (const medication of medications) {
        try {
          for (const timeStr of medication.times) {
            const [hours, minutes] = timeStr.split(":").map(Number);
            const medicationTime = now.clone().set({
              hours,
              minutes,
              seconds: 0,
              milliseconds: 0,
            });

            // Check if this medication time matches current time (within 1 minute)
            if (Math.abs(medicationTime.diff(now, "minutes")) <= 1) {
              // Prevent duplicate notifications
              const existingNotification = await Notification.findOne({
                userId: medication.userId._id,
                medication: medication._id,
                scheduledFor: {
                  $gte: todayStart,
                  $lte: todayEnd,
                },
                "data.time": timeStr,
              });

              if (existingNotification) {
                console.log(`⏭️ Notification already sent for ${medication.name} at ${timeStr}`);
                continue;
              }

              // Create notification in DB
              await Notification.create({
                userId: medication.userId._id,
                type: "medication",
                title: `💊 Time to take ${medication.name}`,
                message: `Dosage: ${medication.dosage} - ${medication.frequency}`,
                medication: medication._id,
                scheduledFor: medicationTime.toDate(),
                data: {
                  medId: medication._id.toString(),
                  time: timeStr,
                  type: "medication-reminder",
                  medication: {
                    name: medication.name,
                    dosage: medication.dosage,
                    frequency: medication.frequency
                  }
                },
                read: false,
              });

              console.log(`✅ Created notification for: ${medication.name} at ${timeStr}`);

              // Send notifications
              await sendMultiChannelNotifications(medication.userId, medication, timeStr);
            }
          }
        } catch (medError) {
          console.error(`❌ Error processing ${medication.name}:`, medError);
        }
      }

      // Mark completed medications
      const completedMeds = await Medication.find({
        endDate: { $lt: todayStart },
        completed: false,
      });

      for (const med of completedMeds) {
        try {
          await Medication.findByIdAndUpdate(med._id, {
            $set: { completed: true, active: false },
          });
          console.log(`🎨 Marked ${med.name} as completed`);
        } catch (error) {
          console.error(`❌ Error marking ${med.name} as completed:`, error);
        }
      }
    } catch (error) {
      console.error("❌ Medication job error:", error);
    }
  });

  console.log("✅ Medication reminder job started successfully");
};

const sendMultiChannelNotifications = async (user, medication, timeStr) => {
  try {
    const userWithPrefs = await User.findById(user._id).select(
      "email notificationPreferences pushSubscriptions"
    );

    if (!userWithPrefs) {
      console.log(`❌ User not found for medication: ${medication.name}`);
      return;
    }

    console.log("🔔 Checking push for user:", userWithPrefs._id.toString());

    // 1. Browser Push
    if (userWithPrefs.canReceivePushNotifications()) {
      try {
     // In your medicationReminder.job.js - ensure this part sends proper data
// In medicationReminder.job.js - ensure this format:
await sendPushNotification(userWithPrefs._id, {
  title: `💊 Time to take ${medication.name}`,
  body: `Dosage: ${medication.dosage} at ${timeStr}`,
  data: {
    url: `${process.env.CLIENT_URL || "http://localhost:5173"}/medications`,
    medId: medication._id.toString(),
    type: "medication-reminder",
    medication: {
      name: medication.name,
      dosage: medication.dosage,
      frequency: medication.frequency
    }
  }
});
        console.log(`📲 Push notification sent for ${medication.name}`);
      } catch (pushError) {
        console.error(`❌ Push notification failed for ${medication.name}:`, pushError);
      }
    }

    // 2. Email
    if (userWithPrefs.canReceiveEmailNotifications()) {
      try {
        await sendMedicationReminderEmail(userWithPrefs.email, medication, timeStr);
        console.log(`📧 Email notification sent to ${userWithPrefs.email}`);
      } catch (emailError) {
        console.error(`❌ Email notification failed for ${medication.name}:`, emailError);
      }
    }

    console.log(`✅ All notifications processed for ${medication.name} at ${timeStr}`);
  } catch (error) {
    console.error("❌ Error sending multi-channel notifications:", error);
  }
};

export default startMedicationReminderJob;
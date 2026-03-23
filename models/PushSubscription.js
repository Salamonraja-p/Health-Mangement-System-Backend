// server/models/PushSubscription.js
import mongoose from "mongoose";

const pushSubscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  subscription: { type: Object, required: true }, // store the full subscription JSON
}, { timestamps: true });

export default mongoose.model("PushSubscription", pushSubscriptionSchema);

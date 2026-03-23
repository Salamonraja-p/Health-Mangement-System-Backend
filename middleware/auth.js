//middleware/auth.js
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({ success: false, message: "User not found" });
    }

    req.user = user; // ✅ attach user
    console.log("✅ Authenticated user:", user._id, user.email);

    next();
  } catch (err) {
    console.error("🚨 Auth error:", err);
    res.status(403).json({ success: false, message: "Invalid or expired token" });
  }
};

export default authMiddleware;

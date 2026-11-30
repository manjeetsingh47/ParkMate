import jwt from "jsonwebtoken";
import env from "../config/env.js";
import User from "../models/User.js";
import Staff from "../models/Staff.js";

// Verify JWT and attach user to req
export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "No token provided." });
    }

    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, env.JWT_SECRET);

    if (decoded.role === "staff") {
      const staff = await Staff.findById(decoded.userId);
      if (!staff) {
        return res.status(401).json({ success: false, message: "Staff account not found." });
      }
      if (staff.status !== "Active") {
        return res.status(403).json({ success: false, message: "Staff account is inactive." });
      }
      req.user = staff;
      req.userId = staff._id;
      req.staffId = staff._id;
      req.userRole = "staff";
      return next();
    }

    const user = await User.findById(decoded.userId).select("-passwordHash");
    if (!user) {
      return res.status(401).json({ success: false, message: "User not found." });
    }

    req.user = user;
    req.userId = user._id;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expired." });
    }
    return res.status(401).json({ success: false, message: "Invalid token." });
  }
}

// Role-based guard
export function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.userRole || req.user?.role;
    if (!req.user || !roles.includes(role)) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }
    next();
  };
}

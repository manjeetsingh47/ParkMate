import User from "../models/User.js";
import bcrypt from "bcryptjs";

// GET /api/users/me
export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.userId).select("-passwordHash").lean();
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.json({
      success: true,
      user: {
        id: user._id,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        vehicles: user.vehicles || [],
      },
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/users/me
export async function updateMe(req, res, next) {
  try {
    const { name, phone, email } = req.body;
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    if (name) user.fullName = name.trim();
    if (phone) user.phone = phone.trim();
    if (email) user.email = email.trim().toLowerCase();

    await user.save();

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/users/me/password
export async function changePassword(req, res, next) {
  try {
    const { cur, next: nextPassword } = req.body;
    if (!cur || !nextPassword || nextPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Invalid password details." });
    }

    const user = await User.findById(req.userId);
    const isMatch = await user.comparePassword(cur);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Current password is incorrect." });
    }

    user.passwordHash = await bcrypt.hash(nextPassword, 10);
    await user.save();

    return res.json({ success: true, message: "Password updated successfully." });
  } catch (err) {
    next(err);
  }
}

// POST /api/users/me/vehicles
export async function addVehicle(req, res, next) {
  try {
    const { number, type = "Car" } = req.body;
    if (!number) {
      return res.status(400).json({ success: false, message: "Vehicle number is required." });
    }

    const user = await User.findById(req.userId);
    user.vehicles.push({ number: number.trim().toUpperCase(), type });
    await user.save();

    return res.status(201).json({ success: true, vehicles: user.vehicles });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/users/me/vehicles/:id
export async function removeVehicle(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    user.vehicles = user.vehicles.filter((v) => v._id.toString() !== req.params.id && String(v.id) !== req.params.id);
    await user.save();

    return res.json({ success: true, vehicles: user.vehicles });
  } catch (err) {
    next(err);
  }
}

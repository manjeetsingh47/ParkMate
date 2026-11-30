import Staff from "../models/Staff.js";
import VehicleActivity from "../models/VehicleActivity.js";
import Booking from "../models/Booking.js";
import ParkingSlot from "../models/ParkingSlot.js";
import ParkingLocation from "../models/ParkingLocation.js";
import { bookingQuery } from "../utils/safeQuery.js";

// GET /api/staff/profile
export async function getProfile(req, res, next) {
  try {
    const staff = await Staff.findById(req.userId).populate("location");
    if (!staff) {
      return res.status(404).json({ success: false, message: "Staff not found." });
    }

    return res.json({
      success: true,
      staff: {
        id: staff.staffId,
        _id: staff._id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        location: staff.location?.name || staff.locationName,
        gate: staff.gate,
        status: staff.status,
      },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/staff/vehicle-activity
export async function recordActivity(req, res, next) {
  try {
    const { vehicleNumber, action } = req.body;
    if (!vehicleNumber || !action) {
      return res.status(400).json({ success: false, message: "Vehicle number and action are required." });
    }

    const staff = await Staff.findById(req.userId).populate("location");
    if (!staff) {
      return res.status(404).json({ success: false, message: "Staff not found." });
    }

    const activity = new VehicleActivity({
      staff: staff._id,
      staffIdString: staff.staffId,
      staffName: staff.name,
      location: staff.location?._id,
      locationName: staff.location?.name || staff.locationName,
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      action,
      gate: `${staff.gate} Gate`,
      time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    });

    await activity.save();

    return res.status(201).json({
      success: true,
      activity: {
        id: activity._id,
        vehicleNumber: activity.vehicleNumber,
        action: activity.action,
        gate: activity.gate,
        time: activity.time,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/staff/vehicle-activity
export async function getActivities(req, res, next) {
  try {
    const activities = await VehicleActivity.find({ staff: req.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const formatted = activities.map((a) => ({
      id: a._id,
      vehicleNumber: a.vehicleNumber,
      action: a.action,
      gate: a.gate,
      time: a.time || new Date(a.createdAt).toLocaleTimeString(),
    }));

    return res.json({ success: true, activities: formatted });
  } catch (err) {
    next(err);
  }
}

function formatExitBooking(booking) {
  const arrival = new Date(booking.arrival);
  const departure = new Date(booking.departure);
  return {
    id: booking.bookingId,
    code: booking.code,
    vehicleNumber: booking.vehicleSummary || Object.values(booking.plates || {}).join(", "),
    slots: booking.slots,
    location: booking.location?.name || "",
    entryTime: arrival.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    scheduledExitTime: departure.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    amount: booking.amount,
    paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus,
    paymentId: booking.paymentId,
    status: booking.status,
  };
}

async function findExitBooking(req) {
  const staff = await Staff.findById(req.userId).populate("location");
  if (!staff) return { staff: null, booking: null };

  const code = String(req.params.code || "").trim();
  const booking = await Booking.findOne({
    $or: [
      { code: code },
      { bookingId: code },
    ],
  }).populate("location").populate("customer", "fullName");

  if (!booking) return { staff, booking: null };

  if (
    staff.location &&
    String(booking.location?._id) !== String(staff.location._id)
  ) {
    return { staff, booking: null, wrongLocation: true };
  }

  return { staff, booking };
}

export async function lookupExitBooking(req, res, next) {
  try {
    const { staff, booking, wrongLocation } = await findExitBooking(req);
    if (!staff) {
      return res.status(404).json({ success: false, message: "Staff not found." });
    }
    if (wrongLocation) {
      return res.status(404).json({
        success: false,
        message: "This booking belongs to another parking location.",
      });
    }
    if (!booking) {
      return res.status(404).json({ success: false, message: "Invalid exit code or booking ID." });
    }
    if (booking.status === "cancelled") {
      return res.status(409).json({ success: false, message: "This booking was cancelled." });
    }

    return res.json({
      success: true,
      booking: formatExitBooking(booking),
    });
  } catch (err) {
    next(err);
  }
}

export async function completeVehicleExit(req, res, next) {
  try {
    const { staff, booking, wrongLocation } = await findExitBooking(req);
    if (!staff) {
      return res.status(404).json({ success: false, message: "Staff not found." });
    }
    if (wrongLocation) {
      return res.status(404).json({
        success: false,
        message: "This booking belongs to another parking location.",
      });
    }
    if (!booking) {
      return res.status(404).json({ success: false, message: "Invalid exit code or booking ID." });
    }
    if (booking.status === "completed") {
      return res.status(409).json({ success: false, message: "Vehicle exit is already completed." });
    }
    if (booking.status === "cancelled") {
      return res.status(409).json({ success: false, message: "This booking was cancelled." });
    }

    if (
      booking.paymentMethod === "pay_at_parking" &&
      booking.paymentStatus !== "Payment Successful"
    ) {
      booking.paymentStatus = "Payment Successful";
      booking.paymentId = `CASH-${Date.now()}`;
      booking.paymentProvider = "cash";
    }

    booking.status = "completed";
    await booking.save();

    await ParkingSlot.updateMany(
      { location: booking.location._id, slotId: { $in: booking.slots } },
      { $set: { status: "Available" } }
    );
    await ParkingLocation.findByIdAndUpdate(booking.location._id, {
      $inc: { occupiedSlots: -booking.slots.length },
    });

    await VehicleActivity.create({
      staff: staff._id,
      staffIdString: staff.staffId,
      staffName: staff.name,
      location: staff.location?._id,
      locationName: staff.location?.name || staff.locationName,
      vehicleNumber:
        booking.vehicleSummary ||
        Object.values(booking.plates || {}).join(", ") ||
        "Vehicle",
      action: "Exit",
      gate: "Exit Gate",
      time: new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });

    return res.json({
      success: true,
      message: "Vehicle exit completed and payment recorded.",
      booking: formatExitBooking(booking),
      exitTime: new Date().toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
  } catch (err) {
    next(err);
  }
}

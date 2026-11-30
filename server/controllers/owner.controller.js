import ParkingLocation from "../models/ParkingLocation.js";
import ParkingSlot from "../models/ParkingSlot.js";
import Booking from "../models/Booking.js";
import Staff from "../models/Staff.js";
import VehicleActivity from "../models/VehicleActivity.js";
import Review from "../models/Review.js";
import { deleteParkingPhoto, uploadParkingPhoto } from "../config/cloudinary.js";
import bcrypt from "bcryptjs";
import { generateStaffId, generateTempPassword } from "../utils/generateId.js";
import { slotQuery, bookingQuery, staffQuery } from "../utils/safeQuery.js";

// GET /api/owner/overview
export async function getOverview(req, res, next) {
  try {
    const locations = await ParkingLocation.find({ owner: req.userId }).lean();
    const locIds = locations.map((l) => l._id);

    const totalSlots = locations.reduce((sum, l) => sum + (l.totalSlots || 0), 0);
    const occupied = locations.reduce((sum, l) => sum + (l.occupiedSlots || 0), 0);

    const bookings = await Booking.find({ location: { $in: locIds } }).lean();
    const activeBookings = bookings.filter((b) => b.status === "active" || b.status === "upcoming").length;
    const totalRevenue = bookings.reduce((sum, b) => sum + (b.amount || 0), 0);

    const todayActivities = await VehicleActivity.find({
      location: { $in: locIds },
    }).sort({ createdAt: -1 }).limit(10).lean();

    const entriesToday = todayActivities.filter((a) => a.action === "Entry").length;
    const exitsToday = todayActivities.filter((a) => a.action === "Exit").length;

    return res.json({
      success: true,
      data: {
        locationsCount: locations.length,
        totalSlots,
        occupied,
        available: Math.max(0, totalSlots - occupied),
        activeBookings,
        totalRevenue,
        entriesToday,
        exitsToday,
        recentActivity: todayActivities,
        locations,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/owner/locations
export async function getLocations(req, res, next) {
  try {
    const locations = await ParkingLocation.find({ owner: req.userId }).lean();
    const formatted = locations.map((l) => ({
      ...l,
      id: l._id,
      slots: l.totalSlots,
      occupied: l.occupiedSlots || 0,
      rate: l.price,
    }));
    return res.json({ success: true, locations: formatted });
  } catch (err) {
    next(err);
  }
}

// POST /api/owner/locations
export async function createLocation(req, res, next) {
  try {
    const { name, address, city, slots, rate, lat, lng } = req.body;
    const latitude = Number(lat);
    const longitude = Number(lng);
    const totalSlots = Number(slots);
    const price = Number(rate);
    if (
      !name?.trim() ||
      !address?.trim() ||
      !city?.trim() ||
      lat === null ||
      lat === undefined ||
      lat === "" ||
      lng === null ||
      lng === undefined ||
      lng === "" ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isInteger(totalSlots) ||
      totalSlots < 1 ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      return res.status(400).json({ success: false, message: "Enter a name, address, city, valid coordinates, slot count, and hourly price." });
    }

    const photo = req.file ? await uploadParkingPhoto(req.file) : null;
    const location = new ParkingLocation({
      owner: req.userId,
      name: name.trim(),
      address: address.trim(),
      area: address.split(",")[0]?.trim() || "",
      city: city.trim(),
      totalSlots,
      price,
      lat: latitude,
      lng: longitude,
      status: "Active",
      photoUrl: photo?.url || "",
      photoPublicId: photo?.publicId || "",
      gates: [
        { type: "Entry", status: "Open" },
        { type: "Exit", status: "Open" },
      ],
    });

    try {
      await location.save();
    } catch (saveError) {
      if (photo) {
        try {
          await deleteParkingPhoto(photo.publicId);
        } catch (cleanupError) {
          console.error("Could not remove unreferenced Cloudinary parking photo:", cleanupError.message);
        }
      }
      throw saveError;
    }

    // Create parking slot records
    const slotsToCreate = [];
    for (let i = 1; i <= Math.min(Number(slots), 20); i++) {
      slotsToCreate.push({
        location: location._id,
        slotId: `A-${String(i).padStart(2, "0")}`,
        type: i % 5 === 0 ? "Bike" : "Car",
        status: "Available",
      });
    }
    await ParkingSlot.insertMany(slotsToCreate);

    return res.status(201).json({
      success: true,
      location: {
        ...location.toObject(),
        id: location._id,
        slots: location.totalSlots,
        occupied: 0,
        rate: location.price,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/owner/slots
export async function getSlots(req, res, next) {
  try {
    const locations = await ParkingLocation.find({ owner: req.userId }).lean();
    const locIds = locations.map((l) => l._id);

    const slots = await ParkingSlot.find({ location: { $in: locIds } })
      .populate("location", "name")
      .lean();

    const formatted = slots.map((s) => ({
      id: s.slotId,
      _id: s._id,
      location: s.location?.name || "",
      type: s.type,
      status: s.status,
    }));

    return res.json({ success: true, slots: formatted });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/owner/slots/:id
export async function updateSlotStatus(req, res, next) {
  try {
    const { status } = req.body;
    const slot = await ParkingSlot.findOne(slotQuery(req.params.id));

    if (!slot) {
      return res.status(404).json({ success: false, message: "Slot not found." });
    }

    slot.status = status;
    await slot.save();

    return res.json({ success: true, slot });
  } catch (err) {
    next(err);
  }
}

// GET /api/owner/bookings
export async function getBookings(req, res, next) {
  try {
    const locations = await ParkingLocation.find({ owner: req.userId }).lean();
    const locIds = locations.map((l) => l._id);

    const bookings = await Booking.find({ location: { $in: locIds } })
      .populate("location", "name")
      .populate("customer", "fullName email")
      .sort({ createdAt: -1 })
      .lean();

    const formatted = bookings.map((b) => ({
      id: b.bookingId,
      _id: b._id,
      customer: b.customer?.fullName || "Customer",
      vehicle: b.vehicleSummary || (b.plates ? Object.values(b.plates).join(", ") : ""),
      location: b.location?.name || "",
      slot: b.slots?.join(", ") || "",
      date: new Date(b.arrival).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      time: new Date(b.arrival).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      amount: b.amount,
      status: b.status.charAt(0).toUpperCase() + b.status.slice(1),
    }));

    return res.json({ success: true, bookings: formatted });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/owner/bookings/:id
export async function updateBookingStatus(req, res, next) {
  try {
    const { status } = req.body;
    const booking = await Booking.findOne(bookingQuery(req.params.id));

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    booking.status = status.toLowerCase();
    await booking.save();

    return res.json({ success: true, booking });
  } catch (err) {
    next(err);
  }
}

// GET /api/owner/gates
export async function getGates(req, res, next) {
  try {
    const locations = await ParkingLocation.find({ owner: req.userId }).lean();
    return res.json({ success: true, locations });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/owner/gates/:locationId/:gateType
export async function toggleGate(req, res, next) {
  try {
    const { locationId, gateType } = req.params;
    const location = await ParkingLocation.findOne({
      _id: locationId,
      owner: req.userId,
    });

    if (!location) {
      return res.status(404).json({ success: false, message: "Location not found." });
    }

    const gate = location.gates.find((g) => g.type.toLowerCase() === gateType.toLowerCase());
    if (gate) {
      gate.status = gate.status === "Open" ? "Closed" : "Open";
    } else {
      location.gates.push({ type: gateType, status: "Open" });
    }

    await location.save();
    return res.json({ success: true, gates: location.gates });
  } catch (err) {
    next(err);
  }
}

// STAFF CRUD FOR OWNER
// GET /api/owner/staff
export async function getStaff(req, res, next) {
  try {
    const staff = await Staff.find({ owner: req.userId }).lean();
    const formatted = staff.map((s) => ({
      id: s.staffId,
      _id: s._id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      location: s.locationName,
      gate: s.gate,
      status: s.status,
      password: s.plainPassword || "Park@123",
    }));

    return res.json({ success: true, staff: formatted });
  } catch (err) {
    next(err);
  }
}

// POST /api/owner/staff
export async function createStaff(req, res, next) {
  try {
    const { name, email, phone, location, gate = "Entry" } = req.body;
    if (!name || !email || !phone || !location) {
      return res.status(400).json({ success: false, message: "All staff details are required." });
    }

    const existingStaff = await Staff.find({ owner: req.userId }).lean();
    const staffId = generateStaffId(existingStaff);
    const plainPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(plainPassword, 10);

    let targetLocation = await ParkingLocation.findOne({
      owner: req.userId,
      $or: [{ name: location }, { _id: location.length === 24 ? location : null }],
    });

    if (!targetLocation) {
      targetLocation = await ParkingLocation.findOne({ owner: req.userId });
    }
    if (!targetLocation) {
      return res.status(400).json({
        success: false,
        message: "Create a parking location before adding staff.",
      });
    }

    const newStaff = new Staff({
      staffId,
      name,
      email,
      phone,
      passwordHash,
      plainPassword,
      owner: req.userId,
      location: targetLocation._id,
      locationName: targetLocation.name,
      gate,
      status: "Active",
    });

    await newStaff.save();

    return res.status(201).json({
      success: true,
      staff: {
        id: newStaff.staffId,
        _id: newStaff._id,
        name: newStaff.name,
        email: newStaff.email,
        phone: newStaff.phone,
        location: newStaff.locationName,
        gate: newStaff.gate,
        status: newStaff.status,
        password: plainPassword,
      },
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/owner/staff/:id/status
export async function toggleStaffStatus(req, res, next) {
  try {
    const staff = await Staff.findOne(
      staffQuery(req.params.id, { owner: req.userId })
    );

    if (!staff) {
      return res.status(404).json({ success: false, message: "Staff member not found." });
    }

    staff.status = staff.status === "Active" ? "Inactive" : "Active";
    await staff.save();

    return res.json({ success: true, status: staff.status });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/owner/staff/:id/reset-password
export async function resetStaffPassword(req, res, next) {
  try {
    const staff = await Staff.findOne(
      staffQuery(req.params.id, { owner: req.userId })
    );

    if (!staff) {
      return res.status(404).json({ success: false, message: "Staff member not found." });
    }

    const plainPassword = generateTempPassword();
    staff.passwordHash = await bcrypt.hash(plainPassword, 10);
    staff.plainPassword = plainPassword;
    await staff.save();

    return res.json({
      success: true,
      staffId: staff.staffId,
      password: plainPassword,
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/owner/staff/:id
export async function deleteStaff(req, res, next) {
  try {
    await Staff.findOneAndDelete(
      staffQuery(req.params.id, { owner: req.userId })
    );

    return res.json({ success: true, message: "Staff member removed." });
  } catch (err) {
    next(err);
  }
}

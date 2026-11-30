import Booking from "../models/Booking.js";
import ParkingLocation from "../models/ParkingLocation.js";
import ParkingSlot from "../models/ParkingSlot.js";
import { generateBookingId, generateEntryCode } from "../utils/generateId.js";
import { spotQuery, bookingQuery } from "../utils/safeQuery.js";
import { syncExpiredBookings } from "../services/bookingStatus.service.js";
import env from "../config/env.js";

// POST /api/bookings
export async function createBooking(req, res, next) {
  try {
    const {
      spotId,
      slots = [],
      plates = {},
      arrival,
      hours = 1,
      paymentMethod = "pay_at_parking",
      paymentStatus,
      paymentId,
      paymentProvider,
    } = req.body;

    if (!spotId) {
      return res.status(400).json({ success: false, message: "Parking spot ID is required." });
    }

    if (!slots.length) {
      return res.status(400).json({ success: false, message: "Please select at least one slot." });
    }

    const spot = await ParkingLocation.findOne(spotQuery(spotId));
    if (!spot) {
      return res.status(404).json({ success: false, message: "Parking location not found." });
    }

    const requestedSlots = [...new Set(slots.map((slot) => String(slot)))];
    const slotRecords = await ParkingSlot.find({
      location: spot._id,
      slotId: { $in: requestedSlots },
    }).lean();

    const unavailableSlots = requestedSlots.filter((slotId) => {
      const record = slotRecords.find((slot) => slot.slotId === slotId);
      return record && ["Booked", "Occupied", "Maintenance"].includes(record.status);
    });

    if (slotRecords.length !== requestedSlots.length || unavailableSlots.length) {
      const missingOrUnavailable =
        slotRecords.length !== requestedSlots.length
          ? "One or more selected slots do not exist."
          : `Slots unavailable: ${unavailableSlots.join(", ")}.`;
      return res.status(409).json({
        success: false,
        message: missingOrUnavailable,
      });
    }

    const arrivalDate = new Date(arrival);
    if (isNaN(arrivalDate.getTime()) || arrivalDate <= new Date()) {
      return res.status(400).json({ success: false, message: "Arrival must be a valid future time." });
    }

    const parsedHours = Number(hours);
    if (!Number.isInteger(parsedHours) || parsedHours < 1 || parsedHours > 24) {
      return res.status(400).json({ success: false, message: "Hours must be a whole number between 1 and 24." });
    }
    if (!["online", "pay_at_parking"].includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: "Invalid payment method." });
    }
    const departureDate = new Date(arrivalDate.getTime() + parsedHours * 60 * 60 * 1000);
    const totalAmount = spot.price * parsedHours * slots.length;

    const bookingId = generateBookingId();
    const entryCode = generateEntryCode();

    const vehicleSummary = slots.map((s) => plates[s] || "Vehicle").join(", ");
    const mockPaymentConfigured =
      paymentMethod === "online" &&
      !env.RAZORPAY_KEY_ID &&
      !env.RAZORPAY_KEY_SECRET &&
      paymentStatus === "Payment Successful" &&
      paymentProvider === "mock" &&
      typeof paymentId === "string" &&
      paymentId.startsWith("mock_pay_");

    const booking = new Booking({
      bookingId,
      customer: req.userId,
      location: spot._id,
      slots: requestedSlots,
      plates,
      vehicleSummary,
      arrival: arrivalDate,
      departure: departureDate,
      hours: parsedHours,
      amount: totalAmount,
      status: "upcoming",
      code: entryCode,
      paymentMethod,
      paymentStatus: mockPaymentConfigured
        ? "Payment Successful"
        : paymentMethod === "online"
          ? "Payment Pending"
          : "Pay at Parking",
      paymentId: mockPaymentConfigured ? paymentId : null,
      paymentProvider: mockPaymentConfigured ? "mock" : null,
    });

    await booking.save();

    // Mark slots as booked
    const updatedSlots = await ParkingSlot.updateMany(
      {
        location: spot._id,
        slotId: { $in: requestedSlots },
        status: "Available",
      },
      { $set: { status: "Booked" } }
    );

    if (updatedSlots.modifiedCount !== requestedSlots.length) {
      await Booking.findByIdAndDelete(booking._id);
      return res.status(409).json({
        success: false,
        message: "One or more selected slots became unavailable. Please choose again.",
      });
    }

    // Update spot occupied count
    await ParkingLocation.findByIdAndUpdate(spot._id, {
      $inc: { occupiedSlots: requestedSlots.length },
    });

    return res.status(201).json({
      success: true,
      booking: {
        id: booking.bookingId,
        _id: booking._id,
        spot: spot.name,
        address: spot.address,
        slots: booking.slots,
        plates: booking.plates,
        vehicle: booking.vehicleSummary,
        date: arrivalDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
        time: `${arrivalDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} - ${departureDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
        amount: booking.amount,
        status: booking.status,
        code: booking.code,
        paymentMethod: booking.paymentMethod,
        paymentStatus: booking.paymentStatus,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/bookings
export async function getMyBookings(req, res, next) {
  try {
    await syncExpiredBookings();
    const { status } = req.query;
    const filter = { customer: req.userId };
    if (status) filter.status = status;

    const bookings = await Booking.find(filter)
      .populate("location")
      .sort({ createdAt: -1 })
      .lean();

    const formatted = bookings.map((b) => {
      const arr = new Date(b.arrival);
      const dep = new Date(b.departure);
      return {
        id: b.bookingId,
        _id: b._id,
        spot: b.location?.name || "Parking Spot",
        photoUrl: b.location?.photoUrl || "",
        art: b.location?.art || "mall",
        address: b.location?.address || b.location?.area || "",
        vehicle: b.vehicleSummary || (b.plates ? Object.values(b.plates).join(", ") : ""),
        date: arr.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
        time: `${arr.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} – ${dep.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
        arrivalAt: arr.toISOString(),
        departureAt: dep.toISOString(),
        amount: b.amount,
        status: b.status,
        code: b.code,
        paymentMethod: b.paymentMethod,
        paymentStatus: b.paymentStatus,
        slots: b.slots,
        plates: b.plates,
      };
    });

    return res.json({ success: true, bookings: formatted });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/bookings/:id/cancel
export async function cancelBooking(req, res, next) {
  try {
    const booking = await Booking.findOne(
      bookingQuery(req.params.id, { customer: req.userId })
    );

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (booking.status === "completed" || booking.status === "cancelled") {
      return res.status(400).json({ success: false, message: `Booking is already ${booking.status}.` });
    }

    booking.status = "cancelled";
    await booking.save();

    // Free slots up
    await ParkingSlot.updateMany(
      { location: booking.location, slotId: { $in: booking.slots } },
      { $set: { status: "Available" } }
    );

    // Decrement occupied count
    await ParkingLocation.findByIdAndUpdate(booking.location, {
      $inc: { occupiedSlots: -booking.slots.length },
    });

    return res.json({ success: true, message: "Booking cancelled successfully." });
  } catch (err) {
    next(err);
  }
}

// POST /api/bookings/:id/extend
export async function extendBooking(req, res, next) {
  try {
    const { durationMinutes = 30 } = req.body;
    const booking = await Booking.findOne(
      bookingQuery(req.params.id, { customer: req.userId })
    ).populate("location");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    const currentDep = new Date(booking.departure);
    const addedMillis = Number(durationMinutes) * 60 * 1000;
    booking.departure = new Date(currentDep.getTime() + addedMillis);
    booking.hours += Number(durationMinutes) / 60;

    const rate = booking.location?.price || 40;
    const extraCharge = Math.round((rate * Number(durationMinutes)) / 60);
    booking.amount += extraCharge;

    await booking.save();

    return res.json({
      success: true,
      message: `Booking extended by ${durationMinutes} minutes. Extra charge: ₹${extraCharge}.`,
      booking,
    });
  } catch (err) {
    next(err);
  }
}

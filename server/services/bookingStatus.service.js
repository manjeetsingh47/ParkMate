import Booking from "../models/Booking.js";
import ParkingSlot from "../models/ParkingSlot.js";
import ParkingLocation from "../models/ParkingLocation.js";

export async function syncExpiredBookings(now = new Date()) {
  const upcoming = await Booking.find({
    status: "upcoming",
    arrival: { $lte: now },
  }).lean();

  if (upcoming.length > 0) {
    await Booking.updateMany(
      {
        _id: { $in: upcoming.map((booking) => booking._id) },
        status: "upcoming",
      },
      { $set: { status: "active" } }
    );
  }

  const expired = await Booking.find({
    status: { $in: ["upcoming", "active"] },
    departure: { $lte: now },
  });

  for (const booking of expired) {
    const locationId = booking.location;
    booking.status = "completed";
    await booking.save();

    await ParkingSlot.updateMany(
      { location: locationId, slotId: { $in: booking.slots } },
      { $set: { status: "Available" } }
    );

    const location = await ParkingLocation.findById(locationId);
    if (location) {
      location.occupiedSlots = Math.max(
        0,
        (location.occupiedSlots || 0) - booking.slots.length
      );
      await location.save();
    }
  }

  return {
    activated: upcoming.length,
    completed: expired.length,
  };
}

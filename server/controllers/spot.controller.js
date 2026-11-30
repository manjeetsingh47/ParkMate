import ParkingLocation from "../models/ParkingLocation.js";
import ParkingSlot from "../models/ParkingSlot.js";
import { getDistanceKm } from "../utils/geo.js";
import { spotQuery } from "../utils/safeQuery.js";
import { syncExpiredBookings } from "../services/bookingStatus.service.js";

// GET /api/spots
export async function getSpots(req, res, next) {
  try {
    await syncExpiredBookings();
    const { q = "", covered, ev, open24, maxPrice, lat, lng, maxDistance } = req.query;

    const filter = { status: "Active" };

    if (covered === "true") filter.covered = true;
    if (ev === "true") filter.ev = true;
    if (open24 === "true") filter.open24 = true;
    if (maxPrice) filter.price = { $lte: Number(maxPrice) };

    let spots = await ParkingLocation.find(filter).lean();

    // Text search filter
    if (q.trim()) {
      const query = q.trim().toLowerCase();
      spots = spots.filter((spot) => {
        const text = `${spot.name} ${spot.area} ${spot.city} ${spot.address}`.toLowerCase();
        return text.includes(query);
      });
    }

    // Distance calculation & filter
    const userLat = Number(lat);
    const userLng = Number(lng);
    const hasCoordinates = Number.isFinite(userLat) && Number.isFinite(userLng);
    const maxDist = maxDistance ? Number(maxDistance) : null;

    spots = spots.map((spot) => {
      let distanceKm = null;
      if (hasCoordinates && Number.isFinite(spot.lat) && Number.isFinite(spot.lng)) {
        distanceKm = Number(getDistanceKm(userLat, userLng, spot.lat, spot.lng).toFixed(2));
      }
      return {
        ...spot,
        id: spot.spotId || spot._id,
        _id: spot._id,
        distanceKm,
        free: Math.max(0, spot.totalSlots - (spot.occupiedSlots || 0)),
        total: spot.totalSlots,
      };
    });

    if (hasCoordinates && maxDist) {
      spots = spots.filter((spot) => spot.distanceKm !== null && spot.distanceKm <= maxDist);
      spots.sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
    }

    return res.json({ success: true, count: spots.length, spots });
  } catch (err) {
    next(err);
  }
}

// GET /api/spots/:id
export async function getSpotById(req, res, next) {
  try {
    await syncExpiredBookings();
    const spot = await ParkingLocation.findOne(spotQuery(req.params.id)).lean();
    if (!spot) {
      return res.status(404).json({ success: false, message: "Parking spot not found." });
    }

    const freeSlots = Math.max(0, spot.totalSlots - (spot.occupiedSlots || 0));

    return res.json({
      success: true,
      spot: {
        ...spot,
        id: spot.spotId || spot._id,
        _id: spot._id,
        free: freeSlots,
        total: spot.totalSlots,
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/spots/:id/slots
export async function getSpotSlots(req, res, next) {
  try {
    await syncExpiredBookings();
    const spot = await ParkingLocation.findOne(spotQuery(req.params.id));
    if (!spot) {
      return res.status(404).json({ success: false, message: "Parking spot not found." });
    }

    let slots = await ParkingSlot.find({ location: spot._id }).sort({ slotId: 1 }).lean();

    // If slots have not been generated yet for this location, generate them dynamically
    if (slots.length === 0) {
      const slotCount = Math.min(spot.totalSlots, 24);
      const generated = [];
      for (let i = 1; i <= slotCount; i++) {
        const slotId = "P" + String(i).padStart(2, "0");
        generated.push({
          location: spot._id,
          slotId,
          type: "Car",
          status: i <= (spot.occupiedSlots || 0) ? "Booked" : "Available",
        });
      }
      slots = await ParkingSlot.insertMany(generated);
    }

    const formattedSlots = slots.map((s) => ({
      id: s.slotId,
      booked: s.status === "Booked" || s.status === "Occupied",
      status: s.status,
      type: s.type,
    }));

    return res.json({ success: true, slots: formattedSlots });
  } catch (err) {
    next(err);
  }
}

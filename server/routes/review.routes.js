import express from "express";
import Review from "../models/Review.js";
import ParkingLocation from "../models/ParkingLocation.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// GET /api/reviews/:locationId
router.get("/:locationId", async (req, res, next) => {
  try {
    const reviews = await Review.find({ location: req.params.locationId })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
});

// POST /api/reviews
router.post("/", authenticate, async (req, res, next) => {
  try {
    const { locationId, rating, comment } = req.body;
    if (!locationId || !rating || !comment) {
      return res.status(400).json({ success: false, message: "Missing review information." });
    }
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be a whole number from 1 to 5." });
    }
    const location = await ParkingLocation.findById(locationId);
    if (!location) {
      return res.status(404).json({ success: false, message: "Parking location not found." });
    }

    const review = new Review({
      customer: req.userId,
      customerName: req.user.fullName || "User",
      location: locationId,
      rating: numericRating,
      comment: comment.trim(),
    });

    await review.save();

    // Recalculate spot average rating
    const allReviews = await Review.find({ location: locationId });
    const avg = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
    await ParkingLocation.findByIdAndUpdate(locationId, {
      rating: Number(avg.toFixed(1)),
      reviews: allReviews.length,
    });

    return res.status(201).json({ success: true, review });
  } catch (err) {
    next(err);
  }
});

export default router;

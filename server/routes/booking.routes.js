import express from "express";
import {
  createBooking,
  getMyBookings,
  cancelBooking,
  extendBooking,
} from "../controllers/booking.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticate);
router.use(requireRole("customer"));

router.post("/", createBooking);
router.get("/", getMyBookings);
router.patch("/:id/cancel", cancelBooking);
router.post("/:id/extend", extendBooking);

export default router;

import express from "express";
import {
  getOverview,
  getLocations,
  createLocation,
  getSlots,
  updateSlotStatus,
  getBookings,
  updateBookingStatus,
  getGates,
  toggleGate,
  getStaff,
  createStaff,
  toggleStaffStatus,
  resetStaffPassword,
  deleteStaff,
} from "../controllers/owner.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import upload from "../middleware/upload.js";

const router = express.Router();

router.use(authenticate);
router.use(requireRole("owner", "admin"));

router.get("/overview", getOverview);
router.get("/locations", getLocations);
router.post("/locations", upload.single("photo"), createLocation);

router.get("/slots", getSlots);
router.patch("/slots/:id", updateSlotStatus);

router.get("/bookings", getBookings);
router.patch("/bookings/:id", updateBookingStatus);

router.get("/gates", getGates);
router.patch("/gates/:locationId/:gateType", toggleGate);

router.get("/staff", getStaff);
router.post("/staff", createStaff);
router.patch("/staff/:id/status", toggleStaffStatus);
router.patch("/staff/:id/reset-password", resetStaffPassword);
router.delete("/staff/:id", deleteStaff);

export default router;

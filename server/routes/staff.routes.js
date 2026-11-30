import express from "express";
import {
  getProfile,
  recordActivity,
  getActivities,
  lookupExitBooking,
  completeVehicleExit,
} from "../controllers/staff.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticate);
router.use(requireRole("staff"));

router.get("/profile", getProfile);
router.post("/vehicle-activity", recordActivity);
router.get("/vehicle-activity", getActivities);
router.get("/exit/:code", lookupExitBooking);
router.post("/exit/:code/complete", completeVehicleExit);

export default router;

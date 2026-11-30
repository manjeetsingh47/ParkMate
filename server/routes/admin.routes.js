import express from "express";
import {
  getOverview,
  getOwners,
  approveOwner,
  rejectOwner,
  getUsers,
  getAllBookings,
} from "../controllers/admin.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticate);
router.use(requireRole("admin"));

router.get("/overview", getOverview);
router.get("/owners", getOwners);
router.patch("/owners/:id/approve", approveOwner);
router.patch("/owners/:id/reject", rejectOwner);

router.get("/users", getUsers);
router.get("/bookings", getAllBookings);

export default router;

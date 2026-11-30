import express from "express";
import {
  getMe,
  updateMe,
  changePassword,
  addVehicle,
  removeVehicle,
} from "../controllers/user.controller.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticate);

router.get("/me", getMe);
router.patch("/me", updateMe);
router.patch("/me/password", changePassword);

router.post("/me/vehicles", addVehicle);
router.delete("/me/vehicles/:id", removeVehicle);

export default router;

import express from "express";
import { createOrder, verifyPayment } from "../controllers/payment.controller.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticate);
router.use(requireRole("customer"));

router.post("/create-order", createOrder);
router.post("/verify", verifyPayment);

export default router;

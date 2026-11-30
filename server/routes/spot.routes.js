import express from "express";
import { getSpots, getSpotById, getSpotSlots } from "../controllers/spot.controller.js";

const router = express.Router();

router.get("/", getSpots);
router.get("/:id", getSpotById);
router.get("/:id/slots", getSpotSlots);

export default router;

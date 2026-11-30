import mongoose from "mongoose";

const parkingSlotSchema = new mongoose.Schema(
  {
    location: { type: mongoose.Schema.Types.ObjectId, ref: "ParkingLocation", required: true },
    slotId: { type: String, required: true }, // "P01", "A-12"
    type: { type: String, enum: ["Car", "Bike", "SUV"], default: "Car" },
    status: {
      type: String,
      enum: ["Available", "Booked", "Occupied", "Maintenance"],
      default: "Available",
    },
  },
  { timestamps: true }
);

parkingSlotSchema.index({ location: 1, slotId: 1 }, { unique: true });

export default mongoose.model("ParkingSlot", parkingSlotSchema);

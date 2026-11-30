import mongoose from "mongoose";

const gateSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Entry", "Exit"], required: true },
    status: { type: String, enum: ["Open", "Closed"], default: "Open" },
  },
  { _id: true }
);

const parkingLocationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    spotId: { type: Number, index: true },
    name: { type: String, required: true, trim: true },
    area: { type: String, default: "", trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, default: "Uttar Pradesh", trim: true },
    country: { type: String, default: "India" },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    price: { type: Number, required: true, min: 0 },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    reviews: { type: Number, default: 0 },
    covered: { type: Boolean, default: false },
    ev: { type: Boolean, default: false },
    open24: { type: Boolean, default: true },
    totalSlots: { type: Number, required: true, min: 1 },
    occupiedSlots: { type: Number, default: 0 },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
    art: { type: String, default: "mall" },
    photoUrl: { type: String, default: "" },
    photoPublicId: { type: String, default: "" },
    gates: {
      type: [gateSchema],
      default: [
        { type: "Entry", status: "Open" },
        { type: "Exit", status: "Open" },
      ],
    },
  },
  { timestamps: true }
);

export default mongoose.model("ParkingLocation", parkingLocationSchema);

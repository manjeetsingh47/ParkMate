import mongoose from "mongoose";

const vehicleActivitySchema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: "Staff" },
    staffIdString: { type: String, default: "" },
    staffName: { type: String, default: "" },
    location: { type: mongoose.Schema.Types.ObjectId, ref: "ParkingLocation" },
    locationName: { type: String, default: "" },
    vehicleNumber: { type: String, required: true, trim: true, uppercase: true },
    action: { type: String, enum: ["Entry", "Exit"], required: true },
    gate: { type: String, default: "Entry" },
    time: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("VehicleActivity", vehicleActivitySchema);

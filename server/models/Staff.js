import mongoose from "mongoose";

const staffSchema = new mongoose.Schema(
  {
    staffId: { type: String, required: true, unique: true }, // "PM-STF-001"
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    passwordHash: { type: String, required: true },
    plainPassword: { type: String }, // temporary storage for demo credential viewing
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    location: { type: mongoose.Schema.Types.ObjectId, ref: "ParkingLocation", required: true },
    locationName: { type: String, default: "" },
    gate: { type: String, enum: ["Entry", "Exit"], default: "Entry" },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  },
  { timestamps: true }
);

export default mongoose.model("Staff", staffSchema);

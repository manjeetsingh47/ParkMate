import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true }, // "PM-12345678"
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    location: { type: mongoose.Schema.Types.ObjectId, ref: "ParkingLocation", required: true },
    slots: [{ type: String, required: true }], // ["P01", "P02"]
    plates: { type: Map, of: String }, // { "P01": "UP 85 AB 1234" }
    vehicleSummary: { type: String, default: "" },
    arrival: { type: Date, required: true },
    departure: { type: Date, required: true },
    hours: { type: Number, required: true, min: 1 },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["upcoming", "active", "completed", "cancelled"],
      default: "upcoming",
    },
    code: { type: String, required: true }, // Entry Code e.g. "PM-48291357"
    paymentMethod: {
      type: String,
      enum: ["online", "pay_at_parking"],
      default: "pay_at_parking",
    },
    paymentStatus: {
      type: String,
      enum: ["Payment Successful", "Payment Pending", "Pay at Parking", "Failed", "Refunded"],
      default: "Pay at Parking",
    },
    paymentId: { type: String, default: null },
    paymentProvider: { type: String, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("Booking", bookingSchema);

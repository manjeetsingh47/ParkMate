import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const vehicleSchema = new mongoose.Schema(
  {
    number: { type: String, required: true },
    type: { type: String, default: "Car" },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["customer", "owner", "admin", "staff"],
      default: "customer",
      required: true,
    },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    countryCode: { type: String, default: "+91" },
    phone: { type: String, trim: true, default: "" },
    passwordHash: { type: String, required: true },
    vehicles: [vehicleSchema],
    status: {
      type: String,
      enum: ["Active", "Inactive", "Pending"],
      default: "Active",
    },
    ownerProfile: {
      parkingName: { type: String, default: "" },
      city: { type: String, default: "" },
      totalSlots: { type: Number, default: 0 },
      approved: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.statics.hashPassword = async function (password) {
  return bcrypt.hash(password, 10);
};

export default mongoose.model("User", userSchema);

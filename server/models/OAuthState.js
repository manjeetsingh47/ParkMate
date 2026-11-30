import mongoose from "mongoose";

const oauthStateSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["google", "apple"], required: true },
    nonce: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("OAuthState", oauthStateSchema);

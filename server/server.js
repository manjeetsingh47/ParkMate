import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import env from "./config/env.js";
import errorHandler from "./middleware/errorHandler.js";

// Routes
import authRoutes from "./routes/auth.routes.js";
import spotRoutes from "./routes/spot.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import ownerRoutes from "./routes/owner.routes.js";
import staffRoutes from "./routes/staff.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import userRoutes from "./routes/user.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import { syncExpiredBookings } from "./services/bookingStatus.service.js";

const app = express();

// Database
connectDB();

// Middlewares
app.use(helmet());
app.use(
  cors({
    origin: [env.CLIENT_URL, "http://localhost:5173", "http://localhost:3000"],
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Health Check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "ParkMate Backend",
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes
app.use("/api/auth", authRoutes);
app.use("/api/spots", spotRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/owner", ownerRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/reviews", reviewRoutes);

// 404 Handler
app.use((_req, res) => {
  res.status(404).json({ success: false, message: "API endpoint not found." });
});

// Central Error Handler
app.use(errorHandler);

// Start Server
const server = app.listen(env.PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 ParkMate Server running on port ${env.PORT}`);
  console.log(`📡 Health check: http://localhost:${env.PORT}/api/health`);
  console.log(`===============================================`);
});

syncExpiredBookings().catch(() => {});

setInterval(() => {
  syncExpiredBookings().catch(() => {});
}, 60 * 1000);

export default app;

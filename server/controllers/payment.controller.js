import crypto from "crypto";
import Razorpay from "razorpay";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import env from "../config/env.js";
import { bookingQuery } from "../utils/safeQuery.js";

let razorpay = null;
if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
  razorpay = new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

// POST /api/payments/create-order
export async function createOrder(req, res, next) {
  try {
    const { bookingId } = req.body;
    if (!bookingId) {
      return res.status(400).json({ success: false, message: "bookingId is required." });
    }

    const booking = await Booking.findOne(bookingQuery(bookingId));

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    if (String(booking.customer) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "You can only pay for your own booking." });
    }

    // Mock fallback when Razorpay credentials aren't set
    if (!razorpay) {
      const mockOrderId = `order_mock_${Date.now()}`;
      return res.json({
        success: true,
        orderId: mockOrderId,
        keyId: "rzp_test_mockKey",
        amount: booking.amount * 100, // paise
        currency: "INR",
      });
    }

    const options = {
      amount: Math.round(booking.amount * 100),
      currency: "INR",
      receipt: booking.bookingId,
    };

    const order = await razorpay.orders.create(options);

    await Payment.create({
      booking: booking._id,
      bookingId: booking.bookingId,
      orderId: order.id,
      amount: booking.amount,
      currency: "INR",
      status: "created",
      provider: "razorpay",
    });

    return res.json({
      success: true,
      orderId: order.id,
      keyId: env.RAZORPAY_KEY_ID,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/payments/verify
export async function verifyPayment(req, res, next) {
  try {
    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const booking = await Booking.findOne(bookingQuery(bookingId));

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    if (String(booking.customer) !== String(req.userId)) {
      return res.status(403).json({ success: false, message: "You can only verify payment for your own booking." });
    }

    // Mock verification
    if (!razorpay || String(razorpay_order_id).startsWith("order_mock_")) {
      booking.paymentStatus = "Payment Successful";
      booking.paymentId = razorpay_payment_id || `mock_pay_${Date.now()}`;
      booking.paymentProvider = "mock";
      await booking.save();

      return res.json({
        verified: true,
        status: "paid",
        message: "Demo payment verified successfully.",
      });
    }

    // Live Razorpay signature verification
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    const isMatch = expectedSignature === razorpay_signature;

    if (!isMatch) {
      return res.status(400).json({
        verified: false,
        status: "failed",
        message: "Payment verification failed: invalid signature.",
      });
    }

    booking.paymentStatus = "Payment Successful";
    booking.paymentId = razorpay_payment_id;
    booking.paymentProvider = "razorpay";
    await booking.save();

    await Payment.findOneAndUpdate(
      { orderId: razorpay_order_id },
      {
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
        status: "paid",
      }
    );

    return res.json({
      verified: true,
      status: "paid",
      message: "Payment verified successfully.",
    });
  } catch (err) {
    next(err);
  }
}

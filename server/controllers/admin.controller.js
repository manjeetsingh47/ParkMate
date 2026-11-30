import User from "../models/User.js";
import Booking from "../models/Booking.js";
import ParkingLocation from "../models/ParkingLocation.js";
import Complaint from "../models/Complaint.js";

// GET /api/admin/overview
export async function getOverview(_req, res, next) {
  try {
    const totalUsers = await User.countDocuments({ role: "customer" });
    const totalOwners = await User.countDocuments({ role: "owner" });
    const pendingOwners = await User.countDocuments({ role: "owner", status: "Pending" });
    const totalBookings = await Booking.countDocuments();

    const revenueResult = await Booking.aggregate([
      { $match: { status: { $in: ["completed", "active"] } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const totalRevenue = revenueResult[0]?.total || 0;

    const recentBookings = await Booking.find()
      .populate("customer", "fullName")
      .populate("location", "name")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const formattedBookings = recentBookings.map((b) => ({
      id: b.bookingId,
      customer: b.customer?.fullName || "Unavailable",
      location: b.location?.name || "Unavailable",
      amount: `₹${b.amount}`,
      status: b.status.charAt(0).toUpperCase() + b.status.slice(1),
    }));

    const pendingOwnerList = await User.find({ role: "owner", status: "Pending" })
      .select("fullName email ownerProfile createdAt")
      .lean();

    const formattedPendingOwners = pendingOwnerList.map((o) => ({
      id: o._id,
      name: o.fullName,
      email: o.email,
      location: o.ownerProfile?.city || "—",
    }));

    return res.json({
      success: true,
      stats: [
        { title: "Total Users", value: totalUsers.toLocaleString(), icon: "users", color: "blue" },
        { title: "Parking Owners", value: totalOwners.toString(), icon: "building", color: "green" },
        { title: "Total Bookings", value: totalBookings.toLocaleString(), icon: "calendar", color: "purple" },
        { title: "Total Revenue", value: `₹${totalRevenue.toLocaleString("en-IN")}`, icon: "wallet", color: "orange" },
      ],
      recentBookings: formattedBookings,
      pendingOwners: formattedPendingOwners,
      totalPendingOwnersCount: pendingOwners,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/owners
export async function getOwners(_req, res, next) {
  try {
    const owners = await User.find({ role: "owner" }).sort({ createdAt: -1 }).lean();
    const formatted = owners.map((o) => ({
      id: o._id,
      name: o.fullName,
      email: o.email,
      location: o.ownerProfile?.city || "—",
      date: new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      status: o.status,
    }));
    return res.json({ success: true, owners: formatted });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/owners/:id/approve
export async function approveOwner(req, res, next) {
  try {
    const owner = await User.findById(req.params.id);
    if (!owner || owner.role !== "owner") {
      return res.status(404).json({ success: false, message: "Owner not found." });
    }

    owner.status = "Active";
    if (owner.ownerProfile) {
      owner.ownerProfile.approved = true;
    }
    await owner.save();

    return res.json({ success: true, message: "Owner approved successfully.", owner });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/owners/:id/reject
export async function rejectOwner(req, res, next) {
  try {
    const owner = await User.findById(req.params.id);
    if (!owner || owner.role !== "owner") {
      return res.status(404).json({ success: false, message: "Owner not found." });
    }

    owner.status = "Inactive";
    await owner.save();

    return res.json({ success: true, message: "Owner rejected." });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/users
export async function getUsers(_req, res, next) {
  try {
    const users = await User.find({ role: "customer" }).sort({ createdAt: -1 }).lean();
    const formatted = users.map((u) => ({
      id: u._id,
      name: u.fullName,
      email: u.email,
      joined: new Date(u.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      status: u.status,
    }));
    return res.json({ success: true, users: formatted });
  } catch (err) {
    next(err);
  }
}

// GET /api/admin/bookings
export async function getAllBookings(_req, res, next) {
  try {
    const bookings = await Booking.find()
      .populate("customer", "fullName")
      .populate("location", "name")
      .sort({ createdAt: -1 })
      .lean();

    const formatted = bookings.map((b) => ({
      id: b.bookingId,
      customer: b.customer?.fullName || "Unavailable",
      location: b.location?.name || "Unavailable",
      date: new Date(b.arrival).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      amount: `₹${b.amount}`,
      status: b.status.charAt(0).toUpperCase() + b.status.slice(1),
    }));

    return res.json({ success: true, bookings: formatted });
  } catch (err) {
    next(err);
  }
}

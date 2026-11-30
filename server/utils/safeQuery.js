import mongoose from "mongoose";

export function isObjectId(val) {
  if (!val || typeof val !== "string") return false;
  return (
    mongoose.Types.ObjectId.isValid(val) &&
    new mongoose.Types.ObjectId(val).toString() === val
  );
}

export function spotQuery(id) {
  if (isObjectId(id)) {
    return { $or: [{ _id: id }, { spotId: isNaN(Number(id)) ? -1 : Number(id) }] };
  }
  const num = Number(id);
  if (!Number.isNaN(num)) {
    return { spotId: num };
  }
  return { name: id };
}

export function bookingQuery(id, extra = {}) {
  const base = isObjectId(id)
    ? { $or: [{ _id: id }, { bookingId: id }] }
    : { bookingId: String(id) };
  return { ...base, ...extra };
}

export function staffQuery(id, extra = {}) {
  const base = isObjectId(id)
    ? { $or: [{ _id: id }, { staffId: id }] }
    : { staffId: String(id) };
  return { ...base, ...extra };
}

export function slotQuery(id, extra = {}) {
  const base = isObjectId(id)
    ? { $or: [{ _id: id }, { slotId: id }] }
    : { slotId: String(id) };
  return { ...base, ...extra };
}

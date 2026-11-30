import crypto from "crypto";

// Generate booking ID like "PM-12345678"
export function generateBookingId() {
  const num = Date.now().toString().slice(-8);
  return `PM-${num}`;
}

// Generate unique entry code like "PM-82749301"
export function generateEntryCode() {
  const rand = crypto.randomInt(10000000, 99999999);
  return `PM-${rand}`;
}

// Generate staff ID like "PM-STF-004" based on the highest existing number
export function generateStaffId(existingStaff) {
  let highest = 0;
  for (const person of existingStaff) {
    const match = String(person.staffId || "").match(/(\d+)$/);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `PM-STF-${String(highest + 1).padStart(3, "0")}`;
}

// Generate a temporary password like "PM@A3K9X2BW"
export function generateTempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let pw = "PM@";
  for (let i = 0; i < 8; i++) {
    pw += chars[crypto.randomInt(chars.length)];
  }
  return pw;
}

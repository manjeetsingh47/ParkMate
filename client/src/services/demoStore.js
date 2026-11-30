export const STAFF_STORAGE_KEY = "parkmate_staff_accounts";
export const CUSTOMER_BOOKINGS_KEY = "parkmate_customer_bookings";

export function readStaffAccounts() {
  try {
    const saved = localStorage.getItem(STAFF_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const accounts = parsed.filter(
          (person) => !String(person.email || "").toLowerCase().endsWith("@example.com")
        );
        if (accounts.length !== parsed.length) {
          localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(accounts));
        }
        return accounts;
      }
    }
  } catch {
    return [];
  }
  return [];
}

export function saveStaffAccounts(staff) {
  try {
    localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staff));
  } catch {
    // The backend will own persistent storage in the integrated application.
  }
}

export function createStaffId(staff) {
  const highest = staff.reduce((max, person) => {
    const match = String(person.id).match(/(\d+)$/);
    return Math.max(max, match ? Number(match[1]) : 0);
  }, 0);
  return `PM-STF-${String(highest + 1).padStart(3, "0")}`;
}

export function createTemporaryPassword() {
  return `PM@${Math.floor(100000 + Math.random() * 900000)}`;
}

export function readCustomerBookings() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOMER_BOOKINGS_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveCustomerBookings(bookings) {
  try {
    localStorage.setItem(CUSTOMER_BOOKINGS_KEY, JSON.stringify(bookings));
  } catch {
    // Local storage may be unavailable.
  }
}

export function createUniqueEntryCode() {
  const existing = new Set(readCustomerBookings().map((booking) => booking.code));
  let code;
  do {
    const random = Math.floor(10000000 + Math.random() * 90000000);
    code = `PM-${random}`;
  } while (existing.has(code));
  return code;
}

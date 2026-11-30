export function getCurrentUserKey() {
  try {
    return (
      localStorage.getItem("pm_user") ||
      sessionStorage.getItem("pm_user") ||
      "anonymous"
    );
  } catch {
    return "anonymous";
  }
}

export function getUserBookingStorageKey() {
  return `parkmate_customer_bookings:${getCurrentUserKey()}`;
}

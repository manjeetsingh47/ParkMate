export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export function getAuthHeaders() {
  const token =
    localStorage.getItem("pm_token") || sessionStorage.getItem("pm_token") || "";
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ========================
// AUTHENTICATION
// ========================

export async function login({ role, identifier, password }) {
  try {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, identifier, password }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Invalid credentials.");
    }

    return {
      token: data.token,
      user: data.user,
    };
  } catch (err) {
    throw err;
  }
}

export async function signup(payload) {
  const res = await fetch(`${API_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Registration failed.");
  }
  return data;
}

export async function fetchSocialAuthConfig() {
  const res = await fetch(`${API_URL}/api/auth/social/config`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to check social sign-in.");
  return data;
}

// ========================
// PARKING SPOTS & SLOTS
// ========================

export async function fetchSpots(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "") {
      query.append(key, val);
    }
  });

  const res = await fetch(`${API_URL}/api/spots?${query.toString()}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load spots.");
  return data.spots;
}

export async function fetchSpotById(id) {
  const res = await fetch(`${API_URL}/api/spots/${id}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load spot.");
  return data.spot;
}

export async function fetchSpotSlots(id) {
  const res = await fetch(`${API_URL}/api/spots/${id}/slots`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load slots.");
  return data.slots;
}

// ========================
// BOOKINGS
// ========================

export async function createBookingApi(bookingData) {
  const res = await fetch(`${API_URL}/api/bookings`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(bookingData),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Booking failed.");
  return data.booking;
}

export async function fetchMyBookings(status) {
  const url = status
    ? `${API_URL}/api/bookings?status=${status}`
    : `${API_URL}/api/bookings`;

  const res = await fetch(url, {
    headers: getAuthHeaders(),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to fetch bookings.");
  return data.bookings;
}

export async function cancelBookingApi(id) {
  const res = await fetch(`${API_URL}/api/bookings/${id}/cancel`, {
    method: "PATCH",
    headers: getAuthHeaders(),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to cancel booking.");
  return data;
}

export async function extendBookingApi(id, durationMinutes) {
  const res = await fetch(`${API_URL}/api/bookings/${id}/extend`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ durationMinutes }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to extend booking.");
  return data;
}

// ========================
// USER PROFILE
// ========================

export async function fetchUserProfile() {
  const res = await fetch(`${API_URL}/api/users/me`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load profile.");
  return data.user;
}

export async function updateUserProfile(profileData) {
  const res = await fetch(`${API_URL}/api/users/me`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify(profileData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update profile.");
  return data.user;
}

export async function changeUserPassword({ cur, next }) {
  const res = await fetch(`${API_URL}/api/users/me/password`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ cur, next }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update password.");
  return data;
}

export async function addUserVehicle(vehicle) {
  const res = await fetch(`${API_URL}/api/users/me/vehicles`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(vehicle),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to add vehicle.");
  return data.vehicles;
}

export async function removeUserVehicle(id) {
  const res = await fetch(`${API_URL}/api/users/me/vehicles/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to remove vehicle.");
  return data.vehicles;
}

// ========================
// STAFF DASHBOARD
// ========================

export async function fetchStaffProfile() {
  const res = await fetch(`${API_URL}/api/staff/profile`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load staff profile.");
  return data.staff;
}

export async function recordStaffActivity({ vehicleNumber, action }) {
  const res = await fetch(`${API_URL}/api/staff/vehicle-activity`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ vehicleNumber, action }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to record activity.");
  return data.activity;
}

export async function fetchStaffActivities() {
  const res = await fetch(`${API_URL}/api/staff/vehicle-activity`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load activities.");
  return data.activities;
}

export async function lookupStaffExit(code) {
  const res = await fetch(`${API_URL}/api/staff/exit/${encodeURIComponent(code)}`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Exit code not found.");
  return data.booking;
}

export async function completeStaffExit(code) {
  const res = await fetch(`${API_URL}/api/staff/exit/${encodeURIComponent(code)}/complete`, {
    method: "POST",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Could not complete vehicle exit.");
  return data;
}

// ========================
// OWNER DASHBOARD
// ========================

export async function fetchOwnerOverview() {
  const res = await fetch(`${API_URL}/api/owner/overview`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load overview.");
  return data.data;
}

export async function fetchOwnerLocations() {
  const res = await fetch(`${API_URL}/api/owner/locations`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load locations.");
  return data.locations;
}

export async function createOwnerLocation(locData, photo) {
  const body = new FormData();
  Object.entries(locData).forEach(([key, value]) => body.append(key, value));
  if (photo) body.append("photo", photo);
  const headers = getAuthHeaders();
  delete headers["Content-Type"];

  const res = await fetch(`${API_URL}/api/owner/locations`, {
    method: "POST",
    headers,
    body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to create location.");
  return data.location;
}

export async function fetchOwnerSlots() {
  const res = await fetch(`${API_URL}/api/owner/slots`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load slots.");
  return data.slots;
}

export async function updateOwnerSlot(id, status) {
  const res = await fetch(`${API_URL}/api/owner/slots/${id}`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update slot.");
  return data.slot;
}

export async function fetchOwnerBookings() {
  const res = await fetch(`${API_URL}/api/owner/bookings`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load bookings.");
  return data.bookings;
}

export async function updateOwnerBookingStatus(id, status) {
  const res = await fetch(`${API_URL}/api/owner/bookings/${id}`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to update booking.");
  return data.booking;
}

export async function fetchOwnerStaffList() {
  const res = await fetch(`${API_URL}/api/owner/staff`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load staff.");
  return data.staff;
}

export async function createOwnerStaffAccount(staffData) {
  const res = await fetch(`${API_URL}/api/owner/staff`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(staffData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to create staff.");
  return data.staff;
}

export async function toggleOwnerStaffStatus(id) {
  const res = await fetch(`${API_URL}/api/owner/staff/${id}/status`, {
    method: "PATCH",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to toggle status.");
  return data;
}

export async function resetOwnerStaffPassword(id) {
  const res = await fetch(`${API_URL}/api/owner/staff/${id}/reset-password`, {
    method: "PATCH",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to reset password.");
  return data;
}

export async function deleteOwnerStaffAccount(id) {
  const res = await fetch(`${API_URL}/api/owner/staff/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete staff.");
  return data;
}

export async function toggleGateStatus(locationId, gateType) {
  const res = await fetch(`${API_URL}/api/owner/gates/${locationId}/${gateType}`, {
    method: "PATCH",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to toggle gate.");
  return data;
}

// ========================
// ADMIN DASHBOARD
// ========================

export async function fetchAdminOverview() {
  const res = await fetch(`${API_URL}/api/admin/overview`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load admin stats.");
  return data;
}

export async function fetchAdminOwners() {
  const res = await fetch(`${API_URL}/api/admin/owners`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load owners.");
  return data.owners;
}

export async function approveOwnerAccount(id) {
  const res = await fetch(`${API_URL}/api/admin/owners/${id}/approve`, {
    method: "PATCH",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to approve owner.");
  return data;
}

export async function rejectOwnerAccount(id) {
  const res = await fetch(`${API_URL}/api/admin/owners/${id}/reject`, {
    method: "PATCH",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to reject owner.");
  return data;
}

export async function fetchAdminUsers() {
  const res = await fetch(`${API_URL}/api/admin/users`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load users.");
  return data.users;
}

export async function fetchAdminBookings() {
  const res = await fetch(`${API_URL}/api/admin/bookings`, {
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to load bookings.");
  return data.bookings;
}

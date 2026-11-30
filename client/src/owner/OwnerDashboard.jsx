import LocationGateManagement from "./LocationGateManagement";
import { useEffect, useState } from "react";
import "./OwnerDashboard.css";
import AppIcon from "../dashboard/Icon.jsx";
import StaffManagement from "./StaffManagement";
import {
  fetchOwnerLocations,
  createOwnerLocation,
  fetchOwnerSlots,
  updateOwnerSlot as apiUpdateSlot,
  fetchOwnerBookings,
  updateOwnerBookingStatus as apiUpdateBooking,
  fetchUserProfile,
} from "../api.js";

const menu = [
  { id: "overview", icon: "grid", label: "Overview" },
  { id: "locations", icon: "pin", label: "My Locations" },
  { id: "gates", icon: "route", label: "Location & Gates" },
  { id: "slots", icon: "parking", label: "Manage Slots" },
  { id: "bookings", icon: "calendar", label: "Bookings" },
  { id: "earnings", icon: "wallet", label: "Earnings & Payments" },
  { id: "analytics", icon: "chart", label: "Analytics" },
  { id: "staff", icon: "users", label: "Staff Management" },
  { id: "reviews", icon: "star", label: "Reviews" },
];

function Status({ value }) {
  return <span className={`owner-status ${value.toLowerCase()}`}>{value}</span>;
}

function OwnerDashboard() {
  const [active, setActive] = useState("overview");
  const [locations, setLocations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [slots, setSlots] = useState([]);
  const [ownerName, setOwnerName] = useState("Owner");
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState("");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [locationPhoto, setLocationPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [savingLocation, setSavingLocation] = useState(false);
  const [newLocation, setNewLocation] = useState({
    name: "",
    address: "",
    city: "",
    lat: "",
    lng: "",
    slots: "",
    rate: "",
  });

  useEffect(() => {
    if (!locationPhoto) {
      setPhotoPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(locationPhoto);
    setPhotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [locationPhoto]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchOwnerLocations(),
      fetchOwnerBookings(),
      fetchOwnerSlots(),
    ])
      .then(([locationsResult, bookingsResult, slotsResult]) => {
        if (!active) return;
        const failures = [];

        if (locationsResult.status === "fulfilled") {
          setLocations(Array.isArray(locationsResult.value) ? locationsResult.value : []);
        } else {
          failures.push(locationsResult.reason.message || "Could not load locations.");
        }

        if (bookingsResult.status === "fulfilled") {
          setBookings(Array.isArray(bookingsResult.value) ? bookingsResult.value : []);
        } else {
          failures.push(bookingsResult.reason.message || "Could not load bookings.");
        }

        if (slotsResult.status === "fulfilled") {
          setSlots(Array.isArray(slotsResult.value) ? slotsResult.value : []);
        } else {
          failures.push(slotsResult.reason.message || "Could not load slots.");
        }

        setDataError(failures.join(" "));
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });

    fetchUserProfile()
      .then((user) => {
        if (active && user?.name) setOwnerName(user.name);
      })
      .catch((error) => {
        console.warn("Could not load owner profile:", error.message);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalSlots = locations.reduce((sum, item) => sum + item.slots, 0);
  const occupied = locations.reduce((sum, item) => sum + item.occupied, 0);
  const available = totalSlots - occupied;

  const totalRevenue = bookings.reduce((sum, item) => sum + item.amount, 0);
  const activeBookings = bookings.filter(
    (item) => item.status === "Active",
  ).length;

  const filteredBookings = bookings.filter((item) =>
    `${item.id} ${item.customer} ${item.vehicle} ${item.location}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  async function addLocation(e) {
    e.preventDefault();
    const lat = Number(newLocation.lat);
    const lng = Number(newLocation.lng);
    const totalSlots = Number(newLocation.slots);
    const hourlyRate = Number(newLocation.rate);

    if (
      !newLocation.name.trim() ||
      !newLocation.address.trim() ||
      !newLocation.city.trim() ||
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180 ||
      !Number.isInteger(totalSlots) ||
      totalSlots < 1 ||
      !Number.isFinite(hourlyRate) ||
      hourlyRate <= 0
    ) {
      setDataError("Enter valid location details, coordinates, slot count, and hourly price.");
      return;
    }

    setSavingLocation(true);
    try {
      const created = await createOwnerLocation(newLocation, locationPhoto);
      if (created) {
        setLocations((prev) => [...prev, created]);
        setDataError("");
        setNewLocation({ name: "", address: "", city: "", lat: "", lng: "", slots: "", rate: "" });
        setLocationPhoto(null);
        setPhotoError("");
        setShowAdd(false);
        return;
      }
    } catch (err) {
      setPhotoError(err.message || "Could not add this parking location.");
      return;
    } finally {
      setSavingLocation(false);
    }
    setDataError("The parking location was not saved.");
  }

  function closeAddLocation() {
    setShowAdd(false);
    setLocationPhoto(null);
    setPhotoError("");
  }

  function updateSlot(id, status) {
    apiUpdateSlot(id, status).catch(() => {});
    setSlots((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, status } : slot)),
    );
  }

  function updateBooking(id, status) {
    apiUpdateBooking(id, status).catch(() => {});
    setBookings((prev) =>
      prev.map((booking) =>
        booking.id === id ? { ...booking, status } : booking,
      ),
    );
  }

  function renderOverview() {
    return (
      <>
        <div className="owner-welcome">
          <div>
            <p className="owner-eyebrow">OWNER WORKSPACE</p>
            <h1>Welcome, {ownerName}</h1>
            <p>Here's what's happening with your parking business today.</p>
          </div>
          <button className="owner-primary" onClick={() => setShowAdd(true)}>
            + Add Location
          </button>
        </div>

        <div className="owner-stats">
          <Stat
            icon="pin"
            title="Total Locations"
            value={locations.length}
            note="Parking locations"
          />
          <Stat
            icon="parking"
            title="Total Parking Slots"
            value={totalSlots}
            note="Across all locations"
          />
          <Stat
            icon="calendar"
            title="Active Bookings"
            value={activeBookings}
            note="Currently active"
          />
          <Stat
            icon="wallet"
            title="Total Revenue"
            value={`₹${totalRevenue.toLocaleString("en-IN")}`}
            note="From your bookings"
          />
          <Stat
            icon="car"
            title="Currently Parked"
            value={occupied}
            note="Across all locations"
          />
        </div>

        <div className="owner-content-grid">
          <section className="owner-panel">
            <div className="owner-panel-heading">
              <div>
                <h3>Parking Occupancy</h3>
                <p>Live overview of your parking capacity</p>
              </div>
              <span className="owner-live">
                <i /> Overview
              </span>
            </div>

            <div className="owner-occupancy">
              <div
                className="owner-donut"
                style={{
                  background: `conic-gradient(#0b8a4a ${totalSlots ? (occupied / totalSlots) * 100 : 0}%, #e9eef7 0)`,
                }}
              >
                <div>
                  <strong>
                    {totalSlots ? Math.round((occupied / totalSlots) * 100) : 0}
                    %
                  </strong>
                  <span>Occupied</span>
                </div>
              </div>
              <div className="owner-legend">
                <div>
                  <i className="dot green-dot" />
                  <span>Occupied</span>
                  <b>{occupied}</b>
                </div>
                <div>
                  <i className="dot grey-dot" />
                  <span>Available</span>
                  <b>{available}</b>
                </div>
                <div>
                  <i className="dot blue-dot" />
                  <span>Total slots</span>
                  <b>{totalSlots}</b>
                </div>
              </div>
            </div>
          </section>

          <section className="owner-panel">
            <div className="owner-panel-heading">
              <div>
                <h3>Quick Actions</h3>
                <p>Manage your parking business</p>
              </div>
            </div>
            <div className="owner-quick-actions">
              <button onClick={() => setShowAdd(true)}>
                <span>＋</span>
                <div>
                  <b>Add Location</b>
                  <small>List a new parking space</small>
                </div>
              </button>
              <button onClick={() => setActive("slots")}>
                <AppIcon name="parking" size={18} />
                <div>
                  <b>Manage Slots</b>
                  <small>Update parking availability</small>
                </div>
              </button>
              <button onClick={() => setActive("bookings")}>
                <AppIcon name="calendar" size={18} />
                <div>
                  <b>View Bookings</b>
                  <small>Check customer reservations</small>
                </div>
              </button>
              <button onClick={() => setActive("analytics")}>
                <AppIcon name="chart" size={18} />
                <div>
                  <b>View Analytics</b>
                  <small>Track your performance</small>
                </div>
              </button>
            </div>
          </section>
        </div>

        <section className="owner-panel owner-table-panel">
          <div className="owner-panel-heading">
            <div>
              <h3>Your Parking Locations</h3>
              <p>Overview of all your listed parking spaces</p>
            </div>
            <button
              className="owner-text-btn"
              onClick={() => setActive("locations")}
            >
              View all →
            </button>
          </div>
          <LocationTable locations={locations.slice(0, 4)} />
        </section>

        <section className="owner-panel owner-table-panel">
          <div className="owner-panel-heading">
            <div>
              <h3>Recent Bookings</h3>
              <p>Latest customer reservations</p>
            </div>
            <button
              className="owner-text-btn"
              onClick={() => setActive("bookings")}
            >
              View all →
            </button>
          </div>
          <BookingTable
            bookings={bookings.slice(0, 4)}
            onUpdate={updateBooking}
          />
        </section>
      </>
    );
  }

  function renderLocations() {
    return (
      <>
        <PageHeading
          title="My Locations"
          subtitle="Manage all your listed parking properties."
          action={
            <button className="owner-primary" onClick={() => setShowAdd(true)}>
              + Add Location
            </button>
          }
        />
        <div className="owner-location-cards">
          {!dataLoading && locations.length === 0 && (
            <p className="owner-empty">No parking locations have been added yet.</p>
          )}
          {locations.map((location) => (
            <div className="owner-location-card" key={location.id}>
              {location.photoUrl && (
                <img
                  className="owner-location-photo"
                  src={location.photoUrl}
                  alt={`${location.name} parking location`}
                  loading="lazy"
                />
              )}
              <div className="owner-location-top">
                <div className="owner-location-symbol"><AppIcon name="pin" size={20} /></div>
                <Status value={location.status} />
              </div>
              <h3>{location.name}</h3>
              <p><AppIcon name="pin" size={14} /> {location.address}</p>
              <div className="owner-location-numbers">
                <div>
                  <strong>{location.slots}</strong>
                  <small>Total slots</small>
                </div>
                <div>
                  <strong>{location.occupied}</strong>
                  <small>Occupied</small>
                </div>
                <div>
                  <strong>₹{location.rate}</strong>
                  <small>Per hour</small>
                </div>
              </div>
              <div className="owner-progress">
                <span
                  style={{
                    width: `${location.slots ? (location.occupied / location.slots) * 100 : 0}%`,
                  }}
                />
              </div>
              <button
                className="owner-outline-btn"
                onClick={() => {
                  setActive("slots");
                }}
              >
                Manage Slots →
              </button>
            </div>
          ))}
        </div>
      </>
    );
  }

  function renderSlots() {
    return (
      <>
        <PageHeading
          title="Manage Parking Slots"
          subtitle="Monitor and update the availability of your parking spaces."
        />
        <div className="owner-panel">
          <div className="owner-panel-heading">
            <div>
              <h3>Slot Availability</h3>
              <p>Change a slot's status using the dropdown.</p>
            </div>
          </div>
          <div className="owner-slot-legend">
            <span>
              <i className="dot green-dot" /> Available
            </span>
            <span>
              <i className="dot red-dot" /> Booked
            </span>
            <span>
              <i className="dot blue-dot" /> Occupied
            </span>
            <span>
              <i className="dot grey-dot" /> Maintenance
            </span>
          </div>
          <div className="owner-slot-grid">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className={`owner-slot ${slot.status.toLowerCase()}`}
              >
                <strong>{slot.id}</strong>
                <small>{slot.type}</small>
                <select
                  value={slot.status}
                  onChange={(e) => updateSlot(slot.id, e.target.value)}
                >
                  <option>Available</option>
                  <option>Booked</option>
                  <option>Occupied</option>
                  <option>Maintenance</option>
                </select>
              </div>
            ))}
          </div>
          {!dataLoading && slots.length === 0 && (
            <p className="owner-empty">No parking slots are available yet.</p>
          )}
        </div>
      </>
    );
  }

  function renderBookings() {
    return (
      <>
        <PageHeading
          title="Bookings"
          subtitle="Track and manage all customer reservations."
        />
        <div className="owner-panel owner-table-panel">
          <div className="owner-panel-heading">
            <div>
              <h3>All Reservations</h3>
              <p>{bookings.length} booking records</p>
            </div>
            <input
              className="owner-search"
              placeholder="Search booking..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <BookingTable bookings={filteredBookings} onUpdate={updateBooking} />
        </div>
      </>
    );
  }

  function renderEarnings() {
    return (
      <>
        <PageHeading
          title="Earnings & Payments"
          subtitle="Track your parking business revenue."
        />
        <div className="owner-stats">
          <Stat
            icon="wallet"
            title="Total Revenue"
            value={`₹${totalRevenue}`}
            note="From your bookings"
          />
          <Stat
            icon="chart"
            title="Completed Payments"
            value={bookings.filter((b) => b.status === "Completed").length}
            note="Completed bookings"
          />
          <Stat
            icon="clock"
            title="Pending Payments"
            value={bookings.filter((b) => b.status === "Active").length}
            note="Active bookings"
          />
          <Stat
            icon="calendar"
            title="Transactions"
            value={bookings.length}
            note="Booking records"
          />
        </div>
        <section className="owner-panel owner-table-panel">
          <div className="owner-panel-heading">
            <div>
              <h3>Transaction History</h3>
              <p>Booking-wise payment records</p>
            </div>
          </div>
          <BookingTable bookings={bookings} onUpdate={updateBooking} />
        </section>
      </>
    );
  }

  function renderAnalytics() {
    return (
      <>
        <PageHeading
          title="Analytics & Reports"
          subtitle="Understand your parking business performance."
        />
        <div className="owner-stats">
          <Stat
            icon="wallet"
            title="Revenue"
            value={`₹${totalRevenue}`}
            note="From your bookings"
          />
          <Stat
            icon="calendar"
            title="Bookings"
            value={bookings.length}
            note="Booking records"
          />
          <Stat
            icon="pin"
            title="Locations"
            value={locations.length}
            note="Listed properties"
          />
          <Stat
            icon="parking"
            title="Occupancy"
            value={`${totalSlots ? Math.round((occupied / totalSlots) * 100) : 0}%`}
            note="Current occupancy"
          />
        </div>
        <section className="owner-panel">
          <div className="owner-panel-heading">
            <div>
              <h3>Occupancy Overview</h3>
              <p>Current capacity based on your registered locations.</p>
            </div>
          </div>
          {locations.length === 0
            ? <p className="owner-empty">Occupancy data will appear after you add a location.</p>
            : <p>{occupied} of {totalSlots} parking slots are occupied.</p>}
        </section>
      </>
    );
  }

  function renderReviews() {
    return (
      <>
        <PageHeading
          title="Reviews & Ratings"
          subtitle="See what customers think about your parking spaces."
        />
        <div className="owner-panel owner-review-summary">
          <div>
            <h3>Customer Feedback</h3>
            <p>Reviews will appear here when customers leave feedback for your locations.</p>
          </div>
        </div>
      </>
    );
  }

  const pageContent = {
    overview: renderOverview,
    locations: renderLocations,
    gates: () => <LocationGateManagement locations={locations} />,
    slots: renderSlots,
    bookings: renderBookings,
    earnings: renderEarnings,
    analytics: renderAnalytics,
    staff: () => <StaffManagement locations={locations} />,
    reviews: renderReviews,
  };

  return (
    <div className="owner-layout">
      <aside className="owner-sidebar">
        <div className="owner-brand">
          <div className="owner-brand-icon">P</div>
          <span>
            Park<span>Mate</span>
          </span>
        </div>

        <div className="owner-sidebar-label">WORKSPACE</div>
        <nav className="owner-navigation">
          {menu.map((item) => (
            <button
              key={item.id}
              className={`owner-nav-item ${active === item.id ? "selected" : ""}`}
              onClick={() => {
                setActive(item.id);
                setSearch("");
              }}
            >
              <span className="owner-icon"><AppIcon name={item.icon} size={19} /></span>
              {item.label}
              {item.id === "bookings" && <small>{activeBookings}</small>}
            </button>
          ))}
        </nav>

        <div className="owner-sidebar-bottom">
          <div className="owner-help">
            <strong>Need help?</strong>
            <p>We're here to support your business.</p>
            <button onClick={() => alert("Contact ParkMate support.")}>
              Contact Support →
            </button>
          </div>
          <button
            className="owner-logout"
            onClick={() => {
              localStorage.removeItem("pm_token");
              localStorage.removeItem("pm_role");
              sessionStorage.removeItem("pm_token");
              sessionStorage.removeItem("pm_role");
              window.location.href = "/login/host";
            }}
          >
            <AppIcon name="logout" size={17} /> Log out
          </button>
        </div>
      </aside>

      <main className="owner-main">
        <header className="owner-topbar">
          <div>
            <span className="owner-top-label">PARKING OWNER</span>
            <h2>Owner Dashboard</h2>
          </div>
          <div className="owner-top-actions">
            <button
              className="owner-notification"
              aria-label="Notifications"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <AppIcon name="bell" size={19} /><i />
            </button>
            <div className="owner-profile">
              <div className="owner-avatar">{ownerName.trim().charAt(0).toUpperCase() || "O"}</div>
              <div>
                <strong>{ownerName}</strong>
                <small>Parking Owner</small>
              </div>
            </div>
            {showNotifications && (
              <div className="owner-notification-popup">
                <strong>Notifications</strong>
                <p>Welcome to your ParkMate Owner Dashboard.</p>
                <p>Your parking management workspace is ready.</p>
              </div>
            )}
          </div>
        </header>

        <div className="owner-page-content">
          {dataError && <p className="owner-empty" role="alert">{dataError}</p>}
          {dataLoading
            ? <p className="owner-empty" role="status">Loading your workspace data...</p>
            : pageContent[active]()}
        </div>
        <footer className="owner-footer">
          © 2026 ParkMate. All rights reserved.
        </footer>
      </main>

      {showAdd && (
        <div className="owner-modal-backdrop" onClick={closeAddLocation}>
          <form
            className="owner-modal"
            onSubmit={addLocation}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="owner-modal-heading">
              <div>
                <h2>Add Parking Location</h2>
                <p>Enter the details of your new property.</p>
              </div>
              <button
                type="button"
                aria-label="Close add location form"
                onClick={closeAddLocation}
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>
            <label>Location Name</label>
            <input
              required
              placeholder="Enter a parking location name"
              value={newLocation.name}
              onChange={(e) =>
                setNewLocation({ ...newLocation, name: e.target.value })
              }
            />
            <label>Full Address</label>
            <input
              required
              placeholder="Enter complete address"
              value={newLocation.address}
              onChange={(e) =>
                setNewLocation({ ...newLocation, address: e.target.value })
              }
            />
            <label>City</label>
            <input
              required
              placeholder="City where the parking is located"
              value={newLocation.city}
              onChange={(e) =>
                setNewLocation({ ...newLocation, city: e.target.value })
              }
            />
            <label htmlFor="owner-location-photo">Parking Photo (optional)</label>
            <input
              id="owner-location-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) {
                  setLocationPhoto(null);
                  setPhotoError("");
                  return;
                }
                if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                  setLocationPhoto(null);
                  setPhotoError("Choose a JPG, PNG, or WebP image.");
                  e.target.value = "";
                  return;
                }
                if (file.size > 5 * 1024 * 1024) {
                  setLocationPhoto(null);
                  setPhotoError("The photo must be 5 MB or smaller.");
                  e.target.value = "";
                  return;
                }
                setLocationPhoto(file);
                setPhotoError("");
              }}
            />
            <small className="owner-photo-help">JPG, PNG, or WebP · up to 5 MB</small>
            {photoError && <p className="owner-photo-error" role="alert">{photoError}</p>}
            {photoPreview && (
              <img className="owner-photo-preview" src={photoPreview} alt="Parking photo preview" />
            )}
            <label>Latitude</label>
            <input
              required
              type="number"
              min="-90"
              max="90"
              step="any"
              placeholder="Enter the location latitude"
              value={newLocation.lat}
              onChange={(e) =>
                setNewLocation({ ...newLocation, lat: e.target.value })
              }
            />
            <label>Longitude</label>
            <input
              required
              type="number"
              min="-180"
              max="180"
              step="any"
              placeholder="Enter the location longitude"
              value={newLocation.lng}
              onChange={(e) =>
                setNewLocation({ ...newLocation, lng: e.target.value })
              }
            />
            <label>Total Parking Slots</label>
            <input
              required
              type="number"
              min="1"
              placeholder="e.g. 40"
              value={newLocation.slots}
              onChange={(e) =>
                setNewLocation({ ...newLocation, slots: e.target.value })
              }
            />
            <label>Price Per Hour (₹)</label>
            <input
              required
              type="number"
              min="1"
              placeholder="e.g. 40"
              value={newLocation.rate}
              onChange={(e) =>
                setNewLocation({ ...newLocation, rate: e.target.value })
              }
            />
            <div className="owner-modal-actions">
              <button
                type="button"
                className="owner-outline-btn"
                onClick={closeAddLocation}
              >
                Cancel
              </button>
              <button type="submit" className="owner-primary" disabled={savingLocation}>
                {savingLocation ? "Saving..." : "Save Location"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, title, value, note }) {
  return (
    <div className="owner-stat-card">
      <div className="owner-stat-top">
        <span>{title}</span>
        <div><AppIcon name={icon} size={20} /></div>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function PageHeading({ title, subtitle, action }) {
  return (
    <div className="owner-page-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function LocationTable({ locations }) {
  return (
    <div className="owner-table-scroll">
      <table className="owner-table">
        <thead>
          <tr>
            <th>LOCATION</th>
            <th>TOTAL SLOTS</th>
            <th>OCCUPIED</th>
            <th>AVAILABLE</th>
            <th>RATE / HR</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {locations.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.name}</strong>
                <small>{item.address}</small>
              </td>
              <td>{item.slots}</td>
              <td>{item.occupied}</td>
              <td>{item.slots - item.occupied}</td>
              <td>₹{item.rate}</td>
              <td>
                <Status value={item.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {locations.length === 0 && (
        <p className="owner-empty">No locations added yet.</p>
      )}
    </div>
  );
}

function BookingTable({ bookings, onUpdate }) {
  return (
    <div className="owner-table-scroll">
      <table className="owner-table">
        <thead>
          <tr>
            <th>BOOKING ID</th>
            <th>CUSTOMER</th>
            <th>VEHICLE</th>
            <th>LOCATION / SLOT</th>
            <th>DATE & TIME</th>
            <th>AMOUNT</th>
            <th>STATUS / ACTION</th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.id}</strong>
              </td>
              <td>{item.customer}</td>
              <td>{item.vehicle}</td>
              <td>
                <strong>{item.location}</strong>
                <small>{item.slot}</small>
              </td>
              <td>
                {item.date}
                <small>{item.time}</small>
              </td>
              <td>
                <strong>₹{item.amount}</strong>
              </td>
              <td>
                <Status value={item.status} />
                <select
                  className="owner-booking-action"
                  value={item.status}
                  onChange={(e) => onUpdate(item.id, e.target.value)}
                >
                  <option>Active</option>
                  <option>Completed</option>
                  <option>Cancelled</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {bookings.length === 0 && (
        <p className="owner-empty">No matching bookings found.</p>
      )}
    </div>
  );
}

export default OwnerDashboard;

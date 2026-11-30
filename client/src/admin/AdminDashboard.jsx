import React, { useEffect, useMemo, useState } from "react";
import "./admin.css";
import AppIcon from "../dashboard/Icon.jsx";
import {
  fetchAdminOverview,
  fetchAdminOwners,
  approveOwnerAccount,
  rejectOwnerAccount,
  fetchAdminUsers,
  fetchAdminBookings,
} from "../api.js";

const navigation = [
  { id: "Overview", icon: "grid", label: "Overview" },
  { id: "Owners", icon: "building", label: "Owner Management" },
  { id: "Users", icon: "users", label: "User Management" },
  { id: "Parking", icon: "parking", label: "Parking Management" },
  { id: "Bookings", icon: "calendar", label: "Bookings" },
  { id: "Payments", icon: "wallet", label: "Payments" },
  { id: "Reports", icon: "chart", label: "Reports & Analytics" },
  { id: "Support", icon: "help", label: "Complaints" },
  { id: "Settings", icon: "settings", label: "Settings" },
];

const STAT_ICONS = {
  "Total Users": "users",
  "Parking Owners": "building",
  "Total Bookings": "calendar",
  "Total Revenue": "wallet",
};

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [owners, setOwners] = useState([]);
  const [ownersLoading, setOwnersLoading] = useState(true);
  const [ownersError, setOwnersError] = useState("");
  const [userList, setUserList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [bookingList, setBookingList] = useState([]);
  const [bookingLoading, setBookingLoading] = useState(true);
  const [bookingError, setBookingError] = useState("");
  const [adminStats, setAdminStats] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchAdminOverview()
      .then((data) => {
        setAdminStats(Array.isArray(data.stats) ? data.stats : []);
      })
      .catch((error) => setStatsError(error.message || "Could not load admin overview."))
      .finally(() => setStatsLoading(false));

    fetchAdminOwners()
      .then((data) => {
        setOwners(Array.isArray(data) ? data : []);
        setOwnersError("");
      })
      .catch((error) => setOwnersError(error.message || "Could not load owners."))
      .finally(() => setOwnersLoading(false));

    fetchAdminUsers()
      .then((data) => {
        setUserList(Array.isArray(data) ? data : []);
        setUsersError("");
      })
      .catch((error) => setUsersError(error.message || "Could not load users."))
      .finally(() => setUsersLoading(false));

    fetchAdminBookings()
      .then((data) => {
        setBookingList(Array.isArray(data) ? data : []);
        setBookingError("");
      })
      .catch((error) => {
        setBookingList([]);
        setBookingError(error.message || "Failed to load bookings.");
      })
      .finally(() => setBookingLoading(false));
  }, []);

  const pendingOwners = owners.filter(
    (owner) => owner.status === "Pending"
  );

  const filteredOwners = useMemo(
    () =>
      owners.filter((owner) =>
        `${owner.name} ${owner.email} ${owner.location}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [owners, search]
  );

  const filteredUsers = userList.filter((user) =>
    `${user.name} ${user.email}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredBookings = bookingList.filter((booking) =>
    `${booking.id} ${booking.customer} ${booking.location}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const updateOwner = (id, status) => {
    if (status === "Approved") {
      approveOwnerAccount(id).catch(() => {});
    } else if (status === "Rejected") {
      rejectOwnerAccount(id).catch(() => {});
    }

    setOwners((previous) =>
      previous.map((owner) =>
        owner.id === id ? { ...owner, status } : owner
      )
    );
  };

  const stats = adminStats;

  const renderOverview = () => (
    <>
      <div className="admin-welcome">
        <div>
          <h2>Dashboard Overview</h2>
          <p>Here's what's happening with your ParkMate platform today.</p>
        </div>
        <span className="admin-date">
          {new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </span>
      </div>

      <div className="admin-stats">
        {statsLoading ? (
          <p className="admin-empty">Loading platform statistics...</p>
        ) : statsError ? (
          <p className="admin-empty" role="alert">{statsError}</p>
        ) : stats.length === 0 ? (
          <p className="admin-empty">No platform statistics available.</p>
        ) : stats.map((stat) => (
          <div className="admin-stat-card" key={stat.title}>
            <div className={`admin-stat-icon ${stat.color}`}>
              <AppIcon name={STAT_ICONS[stat.title] || "chart"} size={19} />
            </div>
            <p>{stat.title}</p>
            <h2>{stat.value}</h2>
            {stat.change && (
              <span className="admin-growth">
                ↗ {stat.change} <small>vs last month</small>
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Recent Bookings</h3>
              <p>Latest parking reservations</p>
            </div>
            <button
              className="admin-text-btn"
              onClick={() => setActiveTab("Bookings")}
            >
              View all →
            </button>
          </div>
          <div className="admin-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Customer</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {bookingList.slice(0, 4).map((booking) => (
                  <tr key={booking.id}>
                    <td className="admin-id">{booking.id}</td>
                    <td>{booking.customer}</td>
                    <td>{booking.amount}</td>
                    <td>
                      <span className={`admin-status ${booking.status.toLowerCase()}`}>
                        {booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {bookingLoading && <p className="admin-empty">Loading bookings...</p>}
            {!bookingLoading && bookingError && (
              <p className="admin-empty">{bookingError}</p>
            )}
            {!bookingLoading && !bookingError && bookingList.length === 0 && (
              <p className="admin-empty">No bookings found in the database.</p>
            )}
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Owner Approvals</h3>
              <p>Registration requests</p>
            </div>
            <span className="admin-count">{pendingOwners.length} Pending</span>
          </div>

          <div className="admin-owner-list">
            {ownersLoading ? (
              <p className="admin-empty">Loading owners...</p>
            ) : ownersError ? (
              <p className="admin-empty" role="alert">{ownersError}</p>
            ) : pendingOwners.length === 0 ? (
              <p className="admin-empty">No pending owner requests.</p>
            ) : (
              pendingOwners.map((owner) => (
                <div className="admin-owner-item" key={owner.id}>
                  <div className="admin-avatar">
                    {owner.name.charAt(0)}
                  </div>
                  <div className="admin-owner-info">
                    <strong>{owner.name}</strong>
                    <span>{owner.location}</span>
                  </div>
                  <div className="admin-owner-actions">
                    <button
                      className="admin-approve"
                      onClick={() => updateOwner(owner.id, "Approved")}
                      title="Approve owner"
                      aria-label="Approve owner"
                    >
                      <AppIcon name="check-circle" size={16} />
                    </button>
                    <button
                      className="admin-reject"
                      onClick={() => updateOwner(owner.id, "Rejected")}
                      title="Reject owner"
                      aria-label="Reject owner"
                    >
                      <AppIcon name="close" size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <button
            className="admin-full-btn"
            onClick={() => setActiveTab("Owners")}
          >
            Manage all owners
          </button>
        </section>
      </div>

    </>
  );

  const renderOwners = () => (
    <section className="admin-panel">
      <div className="admin-panel-heading">
        <div>
          <h3>Owner Management</h3>
          <p>Review and manage parking owner registrations.</p>
        </div>
        <span className="admin-count">{pendingOwners.length} Pending</span>
      </div>
      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Owner</th>
              <th>Email</th>
              <th>Location</th>
              <th>Applied</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredOwners.map((owner) => (
              <tr key={owner.id}>
                <td>{owner.name}</td>
                <td>{owner.email}</td>
                <td>{owner.location}</td>
                <td>{owner.date}</td>
                <td>
                  <span className={`admin-status ${owner.status.toLowerCase()}`}>
                    {owner.status}
                  </span>
                </td>
                <td>
                  {owner.status === "Pending" ? (
                    <div className="admin-owner-actions">
                      <button className="admin-approve" onClick={() => updateOwner(owner.id, "Approved")} aria-label="Approve owner"><AppIcon name="check-circle" size={16} /></button>
                      <button className="admin-reject" onClick={() => updateOwner(owner.id, "Rejected")} aria-label="Reject owner"><AppIcon name="close" size={16} /></button>
                    </div>
                  ) : (
                    <span className="admin-muted">Reviewed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ownersLoading ? (
          <p className="admin-empty">Loading owners...</p>
        ) : ownersError ? (
          <p className="admin-empty" role="alert">{ownersError}</p>
        ) : filteredOwners.length === 0 ? (
          <p className="admin-empty">No owners found.</p>
        ) : null}
      </div>
    </section>
  );

  const renderUsers = () => (
    <section className="admin-panel">
      <div className="admin-panel-heading">
        <div>
          <h3>User Management</h3>
          <p>Registered ParkMate customers.</p>
        </div>
        <span className="admin-count">{userList.length} Users</span>
      </div>
      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Email</th>
              <th>Joined</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>{user.joined}</td>
                <td><span className="admin-status approved">{user.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {usersLoading ? (
          <p className="admin-empty">Loading users...</p>
        ) : usersError ? (
          <p className="admin-empty" role="alert">{usersError}</p>
        ) : filteredUsers.length === 0 ? (
          <p className="admin-empty">No users found.</p>
        ) : null}
      </div>
    </section>
  );

  const renderBookings = () => (
    <section className="admin-panel">
      <div className="admin-panel-heading">
        <div>
          <h3>Booking Management</h3>
          <p>Monitor all parking reservations.</p>
        </div>
        <span className="admin-count">{bookingList.length} Bookings</span>
      </div>
      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Booking ID</th>
              <th>Customer</th>
              <th>Parking Location</th>
              <th>Date</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredBookings.map((booking) => (
              <tr key={booking.id}>
                <td className="admin-id">{booking.id}</td>
                <td>{booking.customer}</td>
                <td>{booking.location}</td>
                <td>{booking.date}</td>
                <td>{booking.amount}</td>
                <td>
                  <span className={`admin-status ${booking.status.toLowerCase()}`}>
                    {booking.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {bookingLoading && <p className="admin-empty">Loading bookings...</p>}
        {!bookingLoading && bookingError && (
          <p className="admin-empty">{bookingError}</p>
        )}
        {!bookingLoading && !bookingError && filteredBookings.length === 0 && (
          <p className="admin-empty">
            {search ? "No matching bookings found." : "No bookings found in the database."}
          </p>
        )}
      </div>
    </section>
  );

  const renderSimpleSection = (title, description, message) => (
    <section className="admin-panel admin-coming-soon">
      <div className="admin-coming-icon"><AppIcon name="grid" size={24} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      <span>{message}</span>
    </section>
  );

  const renderContent = () => {
    switch (activeTab) {
      case "Overview":
        return renderOverview();
      case "Owners":
        return renderOwners();
      case "Users":
        return renderUsers();
      case "Bookings":
        return renderBookings();
      case "Parking":
        return renderSimpleSection("Parking Management", "Manage all parking locations and their slots.", "Next: parking location and slot management integration.");
      case "Payments":
        return renderSimpleSection("Payments & Transactions", "Monitor payments, refunds and platform revenue.", "Next: payment gateway and transaction integration.");
      case "Reports":
        return renderSimpleSection("Reports & Analytics", "Analyze bookings, revenue and platform activity.", "Next: live charts and downloadable reports.");
      case "Support":
        return renderSimpleSection("Complaints & Support", "Review customer and owner complaints.", "Next: complaint tracking and resolution workflow.");
      case "Settings":
        return renderSimpleSection("Admin Settings", "Manage your administrator account and platform preferences.", "Next: profile, password and platform settings.");
      default:
        return renderOverview();
    }
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-icon">P</div>
          <div>
            <h2>ParkMate</h2>
            <span>ADMIN PANEL</span>
          </div>
        </div>

        <div className="admin-sidebar-label">MAIN MENU</div>

        <nav className="admin-nav">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`admin-nav-item ${activeTab === item.id ? "active" : ""}`}
              onClick={() => {
                setActiveTab(item.id);
                setSearch("");
              }}
            >
              <span className="admin-nav-icon"><AppIcon name={item.icon} size={18} /></span>
              {item.label}
              {item.id === "Owners" && pendingOwners.length > 0 && (
                <span className="admin-nav-badge">{pendingOwners.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-profile-mini">
            <div className="admin-avatar admin-avatar-light">A</div>
            <div>
              <strong>Administrator</strong>
              <span>Super Admin</span>
            </div>
          </div>
          <button
            className="admin-logout"
            onClick={() => window.location.href = "/login/admin"}
          >
            ↪ Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-breadcrumb">ParkMate / Admin /</span>
            <strong>{activeTab}</strong>
          </div>
          <div className="admin-topbar-right">
            <div className="admin-search">
              <span>⌕</span>
              <input
                type="search"
                placeholder={`Search ${activeTab.toLowerCase()}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="admin-top-avatar">A</div>
          </div>
        </header>

        <div className="admin-content">
          {renderContent()}
          <footer className="admin-footer">
            © 2026 ParkMate Admin Panel. All rights reserved.
          </footer>
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
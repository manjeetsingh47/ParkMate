
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchStaffProfile,
  fetchStaffActivities,
  recordStaffActivity,
  lookupStaffExit,
  completeStaffExit,
} from "../api.js";

const STAFF_STORAGE_KEY = "parkmate_owner_staff";
const ACTIVITY_STORAGE_KEY = "parkmate_staff_activity";

export default function StaffDashboard() {
  const navigate = useNavigate();

  const [staff, setStaff] = useState(null);
  const [activities, setActivities] = useState([]);
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [exitCode, setExitCode] = useState("");
  const [exitBooking, setExitBooking] = useState(null);
  const [exitTime, setExitTime] = useState("");
  const [message, setMessage] = useState("");

  // Find the correct login session
  function getLoginStorage() {
    if (
      sessionStorage.getItem("pm_token") &&
      sessionStorage.getItem("pm_role") === "staff"
    ) {
      return sessionStorage;
    }

    if (
      localStorage.getItem("pm_token") &&
      localStorage.getItem("pm_role") === "staff"
    ) {
      return localStorage;
    }

    return null;
  }

  // Load logged-in staff
  useEffect(() => {
    const store = getLoginStorage();

    if (!store) {
      navigate("/login/staff", { replace: true });
      return;
    }

    // Try fetching live profile from backend
    fetchStaffProfile()
      .then((data) => {
        if (data && data.id) {
          setStaff(data);
          return fetchStaffActivities();
        }
      })
      .then((acts) => {
        if (Array.isArray(acts)) {
          setActivities(acts);
        }
      })
      .catch(() => {
        // Fallback to localStorage if offline
        const identifier = store.getItem("pm_user");
        let savedStaff = [];
        try {
          savedStaff = JSON.parse(
            localStorage.getItem(STAFF_STORAGE_KEY) || "[]"
          );
        } catch {
          savedStaff = [];
        }

        const currentStaff = savedStaff.find(
          (person) =>
            person.id?.toLowerCase() === identifier?.toLowerCase() &&
            person.status === "Active"
        );

        if (!currentStaff) {
          ["pm_token", "pm_role", "pm_user"].forEach((key) => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
          });
          navigate("/login/staff", { replace: true });
          return;
        }

        setStaff(currentStaff);

        try {
          const savedActivities = JSON.parse(
            localStorage.getItem(ACTIVITY_STORAGE_KEY) || "[]"
          );
          setActivities(
            savedActivities.filter(
              (item) => item.staffId === currentStaff.id
            )
          );
        } catch {
          setActivities([]);
        }
      });
  }, [navigate]);

  // Record vehicle entry or exit
  async function handleVehicleAction(action) {
    if (!vehicleNumber.trim()) {
      setMessage("Please enter vehicle number.");
      return;
    }

    const vNum = vehicleNumber.trim().toUpperCase();

    try {
      const act = await recordStaffActivity({ vehicleNumber: vNum, action });
      if (act) {
        setActivities((prev) => [act, ...prev]);
        setVehicleNumber("");
        setMessage(`Vehicle ${action.toLowerCase()} recorded successfully.`);
        return;
      }
    } catch (err) {
      console.warn("Backend record notice:", err.message);
    }

    const activity = {
      id: Date.now(),
      staffId: staff.id,
      vehicleNumber: vNum,
      action,
      location: staff.location,
      gate: staff.gate,
      time: new Date().toLocaleTimeString(),
    };

    let allActivities = [];

    try {
      allActivities = JSON.parse(
        localStorage.getItem(ACTIVITY_STORAGE_KEY) || "[]"
      );
    } catch {
      allActivities = [];
    }

    const updatedActivities = [activity, ...allActivities];

    localStorage.setItem(
      ACTIVITY_STORAGE_KEY,
      JSON.stringify(updatedActivities)
    );

    setActivities((previous) => [activity, ...previous]);
    setVehicleNumber("");

    setMessage(
      `Vehicle ${action.toLowerCase()} recorded successfully.`
    );
  }

  async function lookupExit() {
    if (!exitCode.trim()) {
      setMessage("Please enter an exit code or booking ID.");
      setExitBooking(null);
      return;
    }

    try {
      const booking = await lookupStaffExit(exitCode.trim());
      setExitBooking(booking);
      setExitTime("");
      setMessage("Booking details found.");
    } catch (error) {
      setExitBooking(null);
      setExitTime("");
      setMessage(error.message || "Exit code not found.");
    }
  }

  async function completeExit() {
    if (!exitBooking) return;

    try {
      const result = await completeStaffExit(exitCode.trim());
      setExitBooking(result.booking);
      setExitTime(result.exitTime);
      setMessage(result.message);
      await fetchStaffActivities()
        .then((acts) => setActivities(Array.isArray(acts) ? acts : []))
        .catch(() => {});
    } catch (error) {
      setMessage(error.message || "Could not complete vehicle exit.");
    }
  }

  function printPaymentSlip() {
    if (!exitBooking) return;

    const slip = window.open("", "_blank");
    if (!slip) {
      setMessage("Please allow pop-ups to print the payment slip.");
      return;
    }

    const safe = (value) =>
      String(value ?? "-").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]);

    slip.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>ParkMate Payment Slip</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #172033; }
            .slip { max-width: 520px; margin: auto; border: 1px solid #dbe2ea; padding: 28px; }
            h1 { color: #16834a; margin-top: 0; }
            .row { display:flex; justify-content:space-between; gap:20px; border-bottom:1px solid #edf0f4; padding:10px 0; }
            .row strong { text-align:right; }
            .paid { background:#eaf8ef; color:#16834a; padding:8px 12px; border-radius:20px; font-weight:bold; }
            @media print { body { padding:0 } .slip { border:0 } }
          </style>
        </head>
        <body>
          <div class="slip">
            <h1>ParkMate</h1>
            <p>Vehicle Exit Payment Slip</p>
            <div class="row"><span>Booking ID</span><strong>${safe(exitBooking.id)}</strong></div>
            <div class="row"><span>Exit Code</span><strong>${safe(exitBooking.code)}</strong></div>
            <div class="row"><span>Vehicle Number</span><strong>${safe(exitBooking.vehicleNumber)}</strong></div>
            <div class="row"><span>Parking Location</span><strong>${safe(exitBooking.location)}</strong></div>
            <div class="row"><span>Entry Time</span><strong>${safe(exitBooking.entryTime)}</strong></div>
            <div class="row"><span>Exit Time</span><strong>${safe(exitTime)}</strong></div>
            <div class="row"><span>Payment Method</span><strong>${safe(exitBooking.paymentMethod === "pay_at_parking" ? "Pay at Parking" : "Online Payment")}</strong></div>
            <div class="row"><span>Payment Status</span><strong class="paid">${safe(exitBooking.paymentStatus)}</strong></div>
            <div class="row"><span>Amount</span><strong>₹${safe(exitBooking.amount)}</strong></div>
            <p>Payment collected and exit completed by ${safe(staff.name)}.</p>
          </div>
          <script>window.onload=()=>window.print()</script>
        </body>
      </html>
    `);
    slip.document.close();
  }

  // Logout
  function handleLogout() {
    ["pm_token", "pm_role", "pm_user"].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });

    navigate("/login/staff", { replace: true });
  }

  if (!staff) {
    return (
      <div style={{ padding: 30, textAlign: "center" }}>
        Loading Staff Dashboard...
      </div>
    );
  }

  const gate = (staff.gate || "").toLowerCase();
  const isEntryDuty = gate.includes("entry");
  const isExitDuty = gate.includes("exit");

  return (
    <div className="staff-dashboard">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .staff-dashboard {
          min-height: 100vh;
          background: #f4f7fb;
          color: #172033;
          font-family: Arial, sans-serif;
        }

        .staff-header {
          background: #111c35;
          color: white;
          padding: 20px 6%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
        }

        .staff-header h2 {
          margin: 0;
          font-size: 23px;
        }

        .staff-header button {
          background: white;
          color: #111c35;
          border: 0;
          padding: 10px 18px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
        }

        .staff-content {
          max-width: 1150px;
          margin: auto;
          padding: 35px 20px;
        }

        .staff-welcome {
          margin-bottom: 25px;
        }

        .staff-welcome h1 {
          margin: 0 0 8px;
          font-size: 28px;
        }

        .staff-welcome p {
          color: #64748b;
          margin: 0;
        }

        .staff-cards {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 18px;
          margin-bottom: 28px;
        }

        .staff-card {
          background: white;
          padding: 23px;
          border-radius: 13px;
          box-shadow: 0 3px 15px #1720330c;
        }

        .staff-card span {
          display: block;
          color: #64748b;
          font-size: 14px;
          margin-bottom: 10px;
        }

        .staff-card h3 {
          margin: 0;
          font-size: 19px;
          overflow-wrap: anywhere;
        }

        .staff-panel {
          background: white;
          padding: 25px;
          border-radius: 13px;
          margin-bottom: 25px;
          box-shadow: 0 3px 15px #1720330c;
        }

        .staff-panel h2 {
          margin: 0 0 20px;
          font-size: 20px;
        }

        .staff-input {
          width: 100%;
          padding: 13px;
          border: 1px solid #dbe2ea;
          border-radius: 8px;
          font-size: 15px;
          margin-bottom: 15px;
        }

        .staff-actions {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }

        .staff-actions button {
          border: 0;
          border-radius: 8px;
          padding: 12px 20px;
          color: white;
          font-weight: 600;
          cursor: pointer;
        }

        .entry-button {
          background: #16834a;
        }

        .exit-button {
          background: #2563eb;
        }

        .staff-message {
          margin-top: 15px;
          color: #16834a;
          font-size: 14px;
        }

        .staff-table-wrap {
          overflow-x: auto;
        }

        .staff-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 500px;
        }

        .staff-table th,
        .staff-table td {
          padding: 14px 10px;
          border-bottom: 1px solid #edf0f4;
          text-align: left;
          font-size: 14px;
        }

        .staff-table th {
          color: #64748b;
          font-weight: 600;
        }

        .staff-empty {
          color: #64748b;
          padding: 15px 0;
        }

        @media(max-width: 700px) {
          .staff-cards {
            grid-template-columns: 1fr;
          }

          .staff-header {
            padding: 17px 20px;
          }

          .staff-welcome h1 {
            font-size: 23px;
          }

          .staff-panel {
            padding: 18px;
          }
        }
      `}</style>

      <header className="staff-header">
        <h2>ParkMate Staff</h2>
        <button onClick={handleLogout}>Logout</button>
      </header>

      <main className="staff-content">
        <section className="staff-welcome">
          <h1>Welcome, {staff.name || "Staff"}!</h1>
          <p>Manage your assigned parking gate operations.</p>
        </section>

        <section className="staff-cards">
          <div className="staff-card">
            <span>Staff ID</span>
            <h3>{staff.id}</h3>
          </div>

          <div className="staff-card">
            <span>Assigned Location</span>
            <h3>{staff.location || "Not assigned"}</h3>
          </div>

          <div className="staff-card">
            <span>Assigned Duty</span>
            <h3>{staff.gate || "Not assigned"}</h3>
          </div>
        </section>

        {isExitDuty && (
          <section className="staff-panel">
            <h2>Vehicle Exit and Payment</h2>
            <input
              className="staff-input"
              type="text"
              placeholder="Enter exit code or booking ID"
              value={exitCode}
              onChange={(event) => {
                setExitCode(event.target.value.toUpperCase());
                setExitBooking(null);
                setExitTime("");
                setMessage("");
              }}
            />
            <div className="staff-actions">
              <button className="exit-button" onClick={lookupExit}>
                Check Booking
              </button>
            </div>

            {exitBooking && (
              <div
                style={{
                  marginTop: "20px",
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "12px",
                }}
              >
                <div className="staff-card">
                  <span>Vehicle Number</span>
                  <h3>{exitBooking.vehicleNumber}</h3>
                </div>
                <div className="staff-card">
                  <span>Parking Amount</span>
                  <h3>₹{exitBooking.amount}</h3>
                </div>
                <div className="staff-card">
                  <span>Entry Time</span>
                  <h3>{exitBooking.entryTime}</h3>
                </div>
                <div className="staff-card">
                  <span>Scheduled Exit</span>
                  <h3>{exitBooking.scheduledExitTime}</h3>
                </div>
                <div className="staff-card">
                  <span>Payment Method</span>
                  <h3>
                    {exitBooking.paymentMethod === "pay_at_parking"
                      ? "Pay at Parking"
                      : "Online Payment"}
                  </h3>
                </div>
                <div className="staff-card">
                  <span>Payment Status</span>
                  <h3>{exitBooking.paymentStatus}</h3>
                </div>
              </div>
            )}

            {exitBooking && exitBooking.status !== "completed" && (
              <div className="staff-actions" style={{ marginTop: "18px" }}>
                {exitBooking.paymentMethod === "pay_at_parking" &&
                  exitBooking.paymentStatus !== "Payment Successful" && (
                    <p style={{ width: "100%", color: "#9a6700", margin: 0 }}>
                      Collect ₹{exitBooking.amount} from the customer before completing exit.
                    </p>
                  )}
                <button className="entry-button" onClick={completeExit}>
                  Confirm Payment and Allow Exit
                </button>
              </div>
            )}

            {exitBooking?.status === "completed" && (
              <div className="staff-actions" style={{ marginTop: "18px" }}>
                <button className="exit-button" onClick={printPaymentSlip}>
                  Print Payment Slip
                </button>
              </div>
            )}
          </section>
        )}

        <section className="staff-panel">
          <h2>Vehicle Operations</h2>

          <input
            className="staff-input"
            type="text"
            placeholder="Enter vehicle number"
            value={vehicleNumber}
            onChange={(event) => {
              setVehicleNumber(event.target.value);
              setMessage("");
            }}
          />

          <div className="staff-actions">
            {isEntryDuty && (
              <button
                className="entry-button"
                onClick={() => handleVehicleAction("Entry")}
              >
                Record Vehicle Entry
              </button>
            )}

            {isExitDuty && (
              <button
                className="exit-button"
                onClick={() => handleVehicleAction("Exit")}
              >
                Record Vehicle Exit
              </button>
            )}

            {!isEntryDuty && !isExitDuty && (
              <p>
                Your gate duty is not assigned correctly.
                Contact the owner.
              </p>
            )}
          </div>

          {message && (
            <p className="staff-message">{message}</p>
          )}
        </section>

        <section className="staff-panel">
          <h2>Recent Vehicle Activity</h2>

          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead>
                <tr>
                  <th>Vehicle Number</th>
                  <th>Action</th>
                  <th>Gate</th>
                  <th>Time</th>
                </tr>
              </thead>

              <tbody>
                {activities.length > 0 ? (
                  activities.map((activity) => (
                    <tr key={activity.id}>
                      <td>{activity.vehicleNumber}</td>
                      <td>{activity.action}</td>
                      <td>{activity.gate || "-"}</td>
                      <td>{activity.time}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="staff-empty">
                      No vehicle activity recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

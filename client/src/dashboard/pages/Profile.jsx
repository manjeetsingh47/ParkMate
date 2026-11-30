import { useEffect, useState } from "react";
import { PageHero } from "../Hero.jsx";
import {
  fetchUserProfile,
  updateUserProfile,
  changeUserPassword,
  addUserVehicle,
  removeUserVehicle,
} from "../../api.js";

export default function Profile() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [vnum, setVnum] = useState("");
  const [vtype, setVtype] = useState("Car");

  const [pw, setPw] = useState({ cur: "", next: "" });
  const [pwMsg, setPwMsg] = useState("");

  useEffect(() => {
    fetchUserProfile()
      .then((user) => {
        if (user) {
          setName(user.name || "");
          setPhone(user.phone || "");
          setEmail(user.email || "");
          if (Array.isArray(user.vehicles)) {
            setVehicles(user.vehicles.map((v) => ({ id: v._id || v.id, number: v.number, type: v.type })));
          }
        }
      })
      .catch((error) => {
        setProfileError(error.message || "Could not load your profile.");
      })
      .finally(() => setProfileLoading(false));
  }, []);

  async function save(e) {
    e.preventDefault();
    try {
      await updateUserProfile({ name, phone, email });
    } catch (err) {
      setProfileError(err.message || "Could not update your profile.");
      return;
    }
    setProfileError("");
    try {
      localStorage.setItem("pm_name", name.trim());
    } catch {
      // Ignore storage errors
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  async function addVehicle(e) {
    e.preventDefault();
    if (!vnum.trim()) return;
    const plate = vnum.trim().toUpperCase();

    try {
      const updated = await addUserVehicle({ number: plate, type: vtype });
      if (Array.isArray(updated)) {
        setVehicles(updated.map((v) => ({ id: v._id || v.id, number: v.number, type: v.type })));
        setVnum("");
        setProfileError("");
        return;
      }
    } catch (err) {
      setProfileError(err.message || "Could not add vehicle.");
      return;
    }

    setProfileError("Could not add vehicle.");
  }

  async function removeVehicle(id) {
    try {
      const updated = await removeUserVehicle(id);
      if (Array.isArray(updated)) {
        setVehicles(updated.map((v) => ({ id: v._id || v.id, number: v.number, type: v.type })));
        setProfileError("");
      }
    } catch (err) {
      setProfileError(err.message || "Could not remove vehicle.");
    }
  }

  async function changePw(e) {
    e.preventDefault();
    if (pw.next.length < 6) {
      setPwMsg("New password must be at least 6 characters.");
      return;
    }

    try {
      await changeUserPassword({ cur: pw.cur, next: pw.next });
      setPwMsg("Password updated successfully.");
      setPw({ cur: "", next: "" });
    } catch (err) {
      setPwMsg(err.message || "Failed to update password.");
    }
  }

  return (
    <>
      <PageHero lead="Account" accent="Settings" sub="Your details, vehicles and password." />
      {profileLoading && <p role="status">Loading your profile...</p>}
      {profileError && <p role="alert" className="muted-s">{profileError}</p>}

      <section className="panel me">
        <span className="avatar big-av">{name.trim()[0] || "?"}</span>
        <div>
          <div className="big">{name}</div>
          <div className="muted-s">{email} · {phone}</div>
        </div>
        <span className="badge b-active">{vehicles.length} vehicle{vehicles.length === 1 ? "" : "s"}</span>
      </section>

      <div className="two">
        <form className="panel" onSubmit={save}>
          <h2>Personal details</h2>
          <div className="f">
            <label htmlFor="pn">Full name</label>
            <input id="pn" type="text" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="f">
            <label htmlFor="pp">Mobile number</label>
            <input id="pp" type="text" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="f">
            <label htmlFor="pe">Email</label>
            <input id="pe" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="actions">
            <button className="btn btn-green" type="submit">
              Save changes
            </button>
            {saved && <span className="ok-text">Saved</span>}
          </div>
        </form>

        <section className="panel">
          <h2>My vehicles</h2>
          <ul className="list">
            {vehicles.map((v) => (
              <li key={v.id}>
                <div>
                  <div className="strong">{v.number}</div>
                  <div className="muted-s">{v.type}</div>
                </div>
                <button className="btn btn-ghost sm" onClick={() => setVehicles((all) => all.filter((x) => x.id !== v.id))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <form className="add-v" onSubmit={addVehicle}>
            <div className="f grow">
              <label htmlFor="vn">Vehicle number</label>
              <input id="vn" type="text" placeholder="MH 12 AB 1234" value={vnum} onChange={(e) => setVnum(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="vt">Type</label>
              <select id="vt" value={vtype} onChange={(e) => setVtype(e.target.value)}>
                <option>Car</option>
                <option>Bike</option>
                <option>SUV</option>
              </select>
            </div>
            <button className="btn btn-green" type="submit">
              Add
            </button>
          </form>
        </section>
      </div>

      <form className="panel pw-form" onSubmit={changePw}>
        <h2>Change password</h2>
        <div className="pw-grid">
          <div className="f">
            <label htmlFor="cp">Current password</label>
            <input id="cp" type="password" autoComplete="current-password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} />
          </div>
          <div className="f">
            <label htmlFor="np">New password</label>
            <input id="np" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          </div>
        </div>
        <div className="actions">
          <button className="btn btn-green" type="submit">
            Update password
          </button>
          {pwMsg && <span className="muted-s">{pwMsg}</span>}
        </div>
      </form>
    </>
  );
}

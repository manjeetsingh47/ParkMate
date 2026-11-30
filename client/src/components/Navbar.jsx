import { Link } from "react-router-dom";
import Logo from "../Logo.jsx";
import "./Navbar.css";

const links = [
  { to: "/login/customer", label: "Find Parking" },
  { to: "/#how-it-works", label: "How It Works" },
  { to: "/#owners", label: "List Your Space" },
  { to: "/#pricing", label: "Pricing" },
  { to: "/#faq", label: "Help" },
];

export default function Navbar() {
  return (
    <header className="nav">
      <div className="nav-inner">

        <Logo tone="light" />

        {/* Navigation Links */}
        <nav className="nav-links">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right Side Buttons */}
        <div className="nav-right">
          <Link to="/login/customer" className="nav-btn nav-btn-secondary">
            Login
          </Link>

          <Link to="/signup/customer" className="nav-btn nav-btn-primary">
            Sign up
          </Link>
        </div>

      </div>
    </header>
  );
}
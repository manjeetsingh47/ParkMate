
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Logo from "./Logo.jsx";
import AppIcon from "./dashboard/Icon.jsx";
import { ROLE_LIST } from "./roles.js";
import { login } from "./api.js";
import SocialAuthButtons from "./auth/SocialAuthButtons.jsx";

export default function LoginPage({ role }) {
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const savedName = (() => {
    try {
      return localStorage.getItem("pm_name") || "";
    } catch {
      return "";
    }
  })();

  const title =
    role.showUserName && savedName
      ? `Welcome, ${savedName}`
      : role.title;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await login({
        role: role.path,
        identifier: identifier.trim(),
        password,
      });

      const store = remember ? localStorage : sessionStorage;

      // Save login session in the selected storage
      store.setItem("pm_token", data.token);
      store.setItem("pm_role", role.path);

      // Save logged-in user identifier
      store.setItem(
        "pm_user",
        data.user?.identifier || identifier.trim()
      );

      if (data.user?.name) {
        localStorage.setItem("pm_name", data.user.name);
      }

      // Redirect to the correct dashboard
      const redirectPath =
        role.redirect ||
        (role.path === "staff"
          ? "/staff/dashboard"
          : role.path === "host"
            ? "/host/dashboard"
            : role.path === "admin"
              ? "/admin/dashboard"
              : "/customer/dashboard");

      navigate(redirectPath, { replace: true });

    } catch (err) {
      setError(
        err.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <Logo />
        <Link to="/" className="topbar-link">
          ← Back to home
        </Link>
      </header>

      <main className="split">
        <section className="login-brand">
          <span className="pill">{role.eyebrow}</span>

          <h1 className="h1">
            Park without <span className="hl">the stress.</span>
          </h1>

          <p className="lead">
            ParkMate helps drivers find, book and pay for a safe spot,
            and helps owners earn from space they already have.
          </p>

          <ul className="checks">
            {role.points.map((p) => (
              <li key={p}>
                <span className="tick"><AppIcon name="check-circle" size={15} /></span> {p}
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div
            className="tabs"
            role="tablist"
            aria-label="Choose account type"
          >
            {ROLE_LIST.map((r) => (
              <NavLink
                key={r.path}
                to={`/login/${r.path}`}
                role="tab"
                className={({ isActive }) =>
                  "tab" + (isActive ? " tab-active" : "")
                }
              >
                {r.tab}
              </NavLink>
            ))}
          </div>

          <h2 className="h2">{title}</h2>
          <p className="muted">{role.subtitle}</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="identifier">
                {role.identifierLabel}
              </label>

              <input
                id="identifier"
                type={role.identifierType}
                autoComplete="username"
                placeholder={role.identifierPlaceholder}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>

              <div className="input-wrap">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  className="toggle"
                  onClick={() =>
                    setShowPassword((s) => !s)
                  }
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="row">
              <label className="check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) =>
                    setRemember(e.target.checked)
                  }
                />
                <span>Keep me logged in</span>
              </label>

              <a
                href="#"
                className="link"
                onClick={(e) => e.preventDefault()}
              >
                Forgot password?
              </a>
            </div>

            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-green btn-block"
              disabled={loading}
            >
              {loading ? "Logging in…" : role.button}
            </button>
          </form>

          {role.path === "customer" && (
            <SocialAuthButtons
              onAuthenticated={({ token, user }) => {
                const store = remember ? localStorage : sessionStorage;
                const otherStore = remember ? sessionStorage : localStorage;
                store.setItem("pm_token", token);
                store.setItem("pm_role", user?.role || "customer");
                store.setItem("pm_user", user?.identifier || user?.email || "");
                otherStore.removeItem("pm_token");
                if (user?.name) localStorage.setItem("pm_name", user.name);
                navigate(role.redirect || "/customer/dashboard", { replace: true });
              }}
            />
          )}

          {role.showSignup && (
            <p className="signup">
              {role.signupText}{" "}
              <Link
                to={`/signup/${role.path}`}
                className="link"
              >
                {role.signupLabel}
              </Link>
            </p>
          )}

          <p className="secure">
            <AppIcon name="lock" size={14} /> Your details are encrypted and secure.
          </p>
        </section>
      </main>

      <footer className="foot">
        © 2026 ParkMate. All rights reserved.
      </footer>
    </div>
  );
}

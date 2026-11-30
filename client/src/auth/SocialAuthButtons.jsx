import { useEffect, useRef, useState } from "react";
import { API_URL, fetchSocialAuthConfig } from "../api.js";
import "./socialAuth.css";

const MESSAGE_TYPE = "parkmate-social-auth";

export default function SocialAuthButtons({ onAuthenticated }) {
  const onAuthenticatedRef = useRef(onAuthenticated);
  const [providers, setProviders] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    onAuthenticatedRef.current = onAuthenticated;
  }, [onAuthenticated]);

  useEffect(() => {
    let active = true;

    fetchSocialAuthConfig()
      .then((config) => {
        if (active) setProviders(config);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "Social sign-in is unavailable.");
          setProviders({ googleEnabled: false, appleEnabled: false });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function startSignIn(provider) {
    if (busy) return;

    setError("");
    setBusy(provider);

    let popup;
    let closePoll;
    let timeout;

    const cleanup = () => {
      window.removeEventListener("message", receiveMessage);
      window.clearInterval(closePoll);
      window.clearTimeout(timeout);
      setBusy("");
    };

    const receiveMessage = (event) => {
      if (
        event.origin !== new URL(API_URL, window.location.origin).origin ||
        event.source !== popup ||
        event.data?.type !== MESSAGE_TYPE
      ) {
        return;
      }

      cleanup();
      if (!event.data.success) {
        setError(event.data.message || "Social sign-in could not be completed.");
        return;
      }

      onAuthenticatedRef.current({
        token: event.data.token,
        user: event.data.user,
      });
    };

    window.addEventListener("message", receiveMessage);
    popup = window.open(
      `${API_URL}/api/auth/${provider}/start`,
      `parkmate-${provider}-signin`,
      "popup,width=520,height=680"
    );

    if (!popup) {
      cleanup();
      setError("Your browser blocked the sign-in popup. Allow popups and try again.");
      return;
    }

    closePoll = window.setInterval(() => {
      if (popup.closed) {
        cleanup();
        setError("The sign-in window was closed before authentication finished.");
      }
    }, 500);

    timeout = window.setTimeout(() => {
      if (!popup.closed) popup.close();
      cleanup();
      setError("Social sign-in timed out. Please try again.");
    }, 120000);
  }

  const configLoading = providers === null;
  const unavailableProviders = providers
    ? [
        !providers.googleEnabled && "Google",
        !providers.appleEnabled && "Apple",
      ].filter(Boolean)
    : [];

  return (
    <div className="oauth-auth">
      <div className="oauth-divider"><span>or continue with</span></div>
      <div className="oauth-buttons">
        <button
          type="button"
          className="oauth-button oauth-google"
          onClick={() => startSignIn("google")}
          disabled={configLoading || !providers?.googleEnabled || Boolean(busy)}
        >
          <strong className="oauth-google-mark" aria-hidden="true">G</strong>
          {busy === "google" ? "Connecting…" : "Continue with Google"}
        </button>
        <button
          type="button"
          className="oauth-button oauth-apple"
          onClick={() => startSignIn("apple")}
          disabled={configLoading || !providers?.appleEnabled || Boolean(busy)}
        >
          <span className="oauth-apple-mark" aria-hidden="true">●</span>
          {busy === "apple" ? "Connecting…" : "Continue with Apple"}
        </button>
      </div>
      {error && <p className="oauth-error" role="alert">{error}</p>}
      {!configLoading && unavailableProviders.length > 0 && (
        <p className="oauth-note">
          {unavailableProviders.join(" and ")} sign-in {unavailableProviders.length === 1 ? "is" : "are"} not configured on the server.
        </p>
      )}
    </div>
  );
}

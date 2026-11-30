import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import User from "../models/User.js";
import Staff from "../models/Staff.js";
import env from "../config/env.js";
import {
  consumeOAuthState,
  createOAuthState,
  exchangeAppleCode,
  exchangeGoogleCode,
  findOrCreateSocialCustomer,
  getOAuthRedirectUri,
  isSocialProviderConfigured,
  verifySocialIdentity,
} from "../services/socialAuth.service.js";

function generateToken(userId, role, extra = {}) {
  return jwt.sign({ userId, role, ...extra }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

// POST /api/auth/signup
export async function signup(req, res, next) {
  try {
    const {
      fullName,
      email,
      countryCode = "+91",
      mobile,
      password,
      role = "user",
      parkingName,
      city,
      totalSlots,
    } = req.body;

    if (!fullName || !email || !mobile || !password) {
      return res.status(400).json({ success: false, message: "Missing required fields." });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email is already registered." });
    }

    const passwordHash = await User.hashPassword(password);
    const normalizedRole = role === "owner" || role === "host" ? "owner" : "customer";

    const user = new User({
      role: normalizedRole,
      fullName,
      email: email.toLowerCase(),
      countryCode,
      phone: mobile,
      passwordHash,
      status: normalizedRole === "owner" ? "Pending" : "Active",
      ownerProfile:
        normalizedRole === "owner"
          ? {
              parkingName: parkingName || "",
              city: city || "",
              totalSlots: Number(totalSlots) || 0,
              approved: false,
            }
          : undefined,
    });

    await user.save();

    const token = generateToken(user._id, user.role);

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        role: user.role === "owner" ? "host" : user.role,
        identifier: user.email,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
      },
      message:
        normalizedRole === "owner"
          ? "Owner account registered successfully. Pending admin approval."
          : "Account created successfully.",
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  try {
    const { role, identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: "Please enter your details." });
    }

    const cleanId = identifier.trim().toLowerCase();

    // 1. Staff login branch
    if (role === "staff") {
      const staffMember = await Staff.findOne({
        staffId: { $regex: new RegExp(`^${cleanId}$`, "i") },
      }).populate("location");

      if (!staffMember) {
        return res.status(401).json({ success: false, message: "Invalid Staff ID or password." });
      }

      if (staffMember.status !== "Active") {
        return res.status(403).json({ success: false, message: "Staff account is inactive. Contact owner." });
      }

      const isMatch = await bcrypt.compare(password, staffMember.passwordHash);
      if (!isMatch && staffMember.plainPassword !== password) {
        return res.status(401).json({ success: false, message: "Invalid Staff ID or password." });
      }

      const token = jwt.sign(
        { userId: staffMember._id, role: "staff", staffId: staffMember.staffId },
        env.JWT_SECRET,
        { expiresIn: "1d" }
      );

      return res.json({
        success: true,
        token,
        user: {
          id: staffMember._id,
          role: "staff",
          identifier: staffMember.staffId,
          name: staffMember.name,
          email: staffMember.email,
          phone: staffMember.phone,
          location: staffMember.location?.name || staffMember.locationName,
          gate: staffMember.gate,
        },
      });
    }

    // 2. Customer, Owner / Host, and Admin login
    const targetRole = role === "host" ? "owner" : role;
    const user = await User.findOne({
      $or: [{ email: cleanId }, { phone: cleanId }],
    });

    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials." });
    }

    if (targetRole && user.role !== targetRole) {
      return res.status(403).json({
        success: false,
        message: `Account found, but registered as a ${user.role}. Please log in under the correct role.`,
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Incorrect email/mobile or password." });
    }

    if (user.role === "owner" && user.status === "Pending") {
      return res.status(403).json({
        success: false,
        message: "Your owner account is currently pending admin verification.",
      });
    }

    if (user.status === "Inactive") {
      return res.status(403).json({ success: false, message: "Account is suspended. Contact support." });
    }

    const token = generateToken(user._id, user.role);

    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        role: user.role === "owner" ? "host" : user.role,
        identifier: user.email,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
      },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/logout
export async function logout(_req, res) {
  return res.json({ success: true, message: "Logged out successfully." });
}

export function getSocialAuthConfig(_req, res) {
  return res.json({
    googleEnabled: isSocialProviderConfigured("google"),
    appleEnabled: isSocialProviderConfigured("apple"),
  });
}

function prepareOAuthPopupResponse(res) {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
}

function sendOAuthPopupResult(res, result) {
  prepareOAuthPopupResponse(res);

  const nonce = randomBytes(18).toString("base64url");
  const origin = new URL(env.CLIENT_URL).origin;
  const message = Buffer.from(JSON.stringify({
    type: "parkmate-social-auth",
    ...result,
  })).toString("base64");

  res.setHeader(
    "Content-Security-Policy",
    `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`
  );
  res.type("html").send(`<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>ParkMate sign-in</title></head>
  <body>
    <p>Returning to ParkMate…</p>
    <script nonce="${nonce}">
      const binary = atob("${message}");
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const message = JSON.parse(new TextDecoder().decode(bytes));
      if (window.opener) {
        window.opener.postMessage(message, ${JSON.stringify(origin)});
        window.close();
      } else {
        document.body.textContent = "Return to ParkMate and try signing in again.";
      }
    </script>
  </body>
</html>`);
}

function oauthFailure(res, provider, error) {
  console.error(`${provider} sign-in failed:`, error.message);
  return sendOAuthPopupResult(res, {
    success: false,
    message: error.publicMessage || `${provider === "google" ? "Google" : "Apple"} sign-in could not be completed.`,
  });
}

export async function startGoogleOAuth(req, res) {
  prepareOAuthPopupResponse(res);
  if (!isSocialProviderConfigured("google")) {
    return sendOAuthPopupResult(res, {
      success: false,
      message: "Google sign-in is not configured on the server yet.",
    });
  }

  try {
    const { state, nonce } = await createOAuthState("google");
    const redirectUri = getOAuthRedirectUri("google", req);
    const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorizationUrl.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      prompt: "select_account",
    }).toString();

    return res.redirect(authorizationUrl.toString());
  } catch (error) {
    return oauthFailure(res, "google", error);
  }
}

export async function googleOAuthCallback(req, res) {
  if (req.query.error) {
    return sendOAuthPopupResult(res, {
      success: false,
      message: "Google sign-in was cancelled or declined.",
    });
  }

  try {
    const oauthState = await consumeOAuthState("google", req.query.state);
    if (!oauthState || typeof req.query.code !== "string") {
      throw new Error("The Google sign-in request expired. Please try again.");
    }

    const redirectUri = getOAuthRedirectUri("google", req);
    const idToken = await exchangeGoogleCode(req.query.code, redirectUri);
    const identity = await verifySocialIdentity("google", idToken, oauthState.nonce);
    const user = await findOrCreateSocialCustomer({
      email: identity.email,
      name: identity.name,
    });

    return sendOAuthPopupResult(res, {
      success: true,
      token: generateToken(user._id, user.role),
      user: {
        id: user._id,
        role: user.role,
        identifier: user.email,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
      },
    });
  } catch (error) {
    return oauthFailure(res, "google", error);
  }
}

export async function startAppleOAuth(req, res) {
  prepareOAuthPopupResponse(res);
  if (!isSocialProviderConfigured("apple")) {
    return sendOAuthPopupResult(res, {
      success: false,
      message: "Apple sign-in is not configured on the server yet.",
    });
  }

  try {
    const { state, nonce } = await createOAuthState("apple");
    const authorizationUrl = new URL("https://appleid.apple.com/auth/authorize");
    authorizationUrl.search = new URLSearchParams({
      client_id: env.APPLE_CLIENT_ID,
      redirect_uri: getOAuthRedirectUri("apple", req),
      response_type: "code id_token",
      response_mode: "form_post",
      scope: "name email",
      state,
      nonce,
    }).toString();

    return res.redirect(authorizationUrl.toString());
  } catch (error) {
    return oauthFailure(res, "apple", error);
  }
}

export async function appleOAuthCallback(req, res) {
  if (req.body.error) {
    return sendOAuthPopupResult(res, {
      success: false,
      message: "Apple sign-in was cancelled or declined.",
    });
  }

  try {
    const oauthState = await consumeOAuthState("apple", req.body.state);
    if (!oauthState || typeof req.body.code !== "string") {
      throw new Error("The Apple sign-in request expired. Please try again.");
    }

    const idToken = await exchangeAppleCode(
      req.body.code,
      getOAuthRedirectUri("apple", req)
    );
    const identity = await verifySocialIdentity("apple", idToken, oauthState.nonce);
    let appleUser = req.body.user;

    if (typeof appleUser === "string") {
      try {
        appleUser = JSON.parse(appleUser);
      } catch {
        appleUser = null;
      }
    }

    const firstName = typeof appleUser?.name?.firstName === "string"
      ? appleUser.name.firstName
      : "";
    const lastName = typeof appleUser?.name?.lastName === "string"
      ? appleUser.name.lastName
      : "";
    const user = await findOrCreateSocialCustomer({
      email: identity.email,
      name: [firstName, lastName].filter(Boolean).join(" ") || identity.name,
    });

    return sendOAuthPopupResult(res, {
      success: true,
      token: generateToken(user._id, user.role),
      user: {
        id: user._id,
        role: user.role,
        identifier: user.email,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
      },
    });
  } catch (error) {
    return oauthFailure(res, "apple", error);
  }
}

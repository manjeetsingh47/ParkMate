import { createPublicKey, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import OAuthState from "../models/OAuthState.js";
import User from "../models/User.js";
import env from "../config/env.js";

const providers = {
  google: {
    authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    jwksUrl: "https://www.googleapis.com/oauth2/v3/certs",
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    algorithm: "RS256",
  },
  apple: {
    authorizationUrl: "https://appleid.apple.com/auth/authorize",
    tokenUrl: "https://appleid.apple.com/auth/token",
    jwksUrl: "https://appleid.apple.com/auth/keys",
    issuer: "https://appleid.apple.com",
    algorithm: "ES256",
  },
};

const jwksCache = new Map();

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export function isSocialProviderConfigured(provider) {
  if (provider === "google") {
    return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  }

  if (provider === "apple") {
    return Boolean(
      env.APPLE_CLIENT_ID &&
      env.APPLE_TEAM_ID &&
      env.APPLE_KEY_ID &&
      env.APPLE_PRIVATE_KEY &&
      env.APPLE_REDIRECT_URI
    );
  }

  return false;
}

export function getOAuthRedirectUri(provider, request) {
  if (provider === "google") {
    return env.GOOGLE_REDIRECT_URI ||
      `${request.protocol}://${request.get("host")}/api/auth/google/callback`;
  }

  return env.APPLE_REDIRECT_URI;
}

export async function createOAuthState(provider) {
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");

  await OAuthState.create({
    state,
    nonce,
    provider,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  return { state, nonce };
}

export async function consumeOAuthState(provider, state) {
  if (typeof state !== "string" || !state) return null;

  return OAuthState.findOneAndDelete({
    provider,
    state,
    expiresAt: { $gt: new Date() },
  });
}

function getClientId(provider) {
  return provider === "google" ? env.GOOGLE_CLIENT_ID : env.APPLE_CLIENT_ID;
}

function getJwks(provider) {
  const config = providers[provider];
  const cached = jwksCache.get(provider);

  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.keys);
  }

  return fetchWithTimeout(config.jwksUrl)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`${provider} public keys could not be loaded.`);
      }

      const { keys } = await response.json();
      if (!Array.isArray(keys)) {
        throw new Error(`${provider} returned an invalid public-key set.`);
      }

      const cacheControl = response.headers.get("cache-control") || "";
      const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1]) || 3600;
      jwksCache.set(provider, {
        keys,
        expiresAt: Date.now() + Math.min(maxAge, 86400) * 1000,
      });

      return keys;
    });
}

async function getSigningKey(provider, keyId) {
  let keys = await getJwks(provider);
  let jwk = keys.find((key) => key.kid === keyId && key.use === "sig");

  if (!jwk) {
    jwksCache.delete(provider);
    keys = await getJwks(provider);
    jwk = keys.find((key) => key.kid === keyId && key.use === "sig");
  }

  if (!jwk) {
    throw new Error(`${provider} signing key was not found.`);
  }

  return createPublicKey({ key: jwk, format: "jwk" });
}

export async function verifySocialIdentity(provider, idToken, expectedNonce) {
  const config = providers[provider];
  const decoded = typeof idToken === "string" ? jwt.decode(idToken, { complete: true }) : null;

  if (
    !config ||
    !isSocialProviderConfigured(provider) ||
    !decoded?.header?.kid ||
    decoded.header.alg !== config.algorithm
  ) {
    throw new Error("The social sign-in token is invalid.");
  }

  const key = await getSigningKey(provider, decoded.header.kid);
  const claims = jwt.verify(idToken, key, {
    algorithms: [config.algorithm],
    audience: getClientId(provider),
    issuer: config.issuer,
    clockTolerance: 5,
  });

  if (typeof expectedNonce !== "string" || claims.nonce !== expectedNonce) {
    throw new Error("The social sign-in nonce did not match.");
  }

  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  const verified = claims.email_verified === true || claims.email_verified === "true";

  if (!email || !verified) {
    throw new Error("A verified email address is required for social sign-in.");
  }

  return { email, name: typeof claims.name === "string" ? claims.name : "" };
}

export async function exchangeGoogleCode(code, redirectUri) {
  const response = await fetchWithTimeout(providers.google.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = await response.json();
  if (!response.ok || typeof data.id_token !== "string") {
    throw new Error("Google did not return a valid sign-in token.");
  }

  return data.id_token;
}

function createAppleClientSecret() {
  const privateKey = env.APPLE_PRIVATE_KEY.replace(/\\n/g, "\n");
  const issuedAt = Math.floor(Date.now() / 1000);

  return jwt.sign(
    {
      iss: env.APPLE_TEAM_ID,
      iat: issuedAt,
      exp: issuedAt + 5 * 60,
      aud: "https://appleid.apple.com",
      sub: env.APPLE_CLIENT_ID,
    },
    privateKey,
    { algorithm: "ES256", keyid: env.APPLE_KEY_ID }
  );
}

export async function exchangeAppleCode(code, redirectUri) {
  const response = await fetchWithTimeout(providers.apple.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.APPLE_CLIENT_ID,
      client_secret: createAppleClientSecret(),
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = await response.json();
  if (!response.ok || typeof data.id_token !== "string") {
    throw new Error("Apple did not return a valid sign-in token.");
  }

  return data.id_token;
}

export async function findOrCreateSocialCustomer({ email, name }) {
  let user = await User.findOne({ email });

  if (user && user.role !== "customer") {
    const error = new Error(`This email belongs to a ${user.role} account. Use that account's login.`);
    error.publicMessage = error.message;
    throw error;
  }

  if (user?.status === "Inactive") {
    const error = new Error("This account is inactive. Contact support.");
    error.publicMessage = error.message;
    throw error;
  }

  if (!user) {
    const fullName = name.trim().slice(0, 120) || email.split("@")[0];
    user = new User({
      role: "customer",
      fullName,
      email,
      phone: "",
      passwordHash: await User.hashPassword(randomBytes(48).toString("base64url")),
      status: "Active",
    });
    await user.save();
  }

  return user;
}

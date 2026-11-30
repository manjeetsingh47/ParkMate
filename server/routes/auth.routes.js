import express from "express";
import {
  appleOAuthCallback,
  getSocialAuthConfig,
  googleOAuthCallback,
  login,
  logout,
  signup,
  startAppleOAuth,
  startGoogleOAuth,
} from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", logout);
router.get("/social/config", getSocialAuthConfig);
router.get("/google/start", startGoogleOAuth);
router.get("/google/callback", googleOAuthCallback);
router.get("/apple/start", startAppleOAuth);
router.post("/apple/callback", appleOAuthCallback);

export default router;

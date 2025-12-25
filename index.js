// Initialize Sentry BEFORE importing Express
require("dotenv").config();
const Sentry = require("@sentry/node");

Sentry.init({
  dsn: process.env.SENTRY_DSN, // ❗ must be set in env
  environment: process.env.NODE_ENV || "development",
  release: "express-sentry-demo@1.0.0",
  serverName: "api-server-1",

  // Capture 100% in dev, 10% in prod
  tracesSampleRate:
    process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Ignore noisy errors
  ignoreErrors: ["ECONNRESET", "Socket hang up"],

  // Only initialize if DSN is provided
  enabled: !!process.env.SENTRY_DSN,
});

const express = require("express");
const app = express();

/* ======================
   SENTRY MIDDLEWARE
   ====================== */

// MUST be first
app.use(Sentry.Handlers.requestHandler());
app.use(Sentry.Handlers.tracingHandler());

/* ======================
   APP MIDDLEWARE
   ====================== */

app.use(express.json());

/* ======================
   ROUTES
   ====================== */

app.get("/", (req, res) => {
  res.json({
    message: "Welcome to Express + Sentry Demo",
    endpoints: [
      "/success",
      "/error",
      "/async-error",
      "/manual-error",
      "/user-context",
      "/performance",
    ],
  });
});

app.get("/success", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/error", (req, res) => {
  throw new Error("Test error captured automatically by Sentry");
});

app.get("/async-error", async (req, res, next) => {
  try {
    await new Promise((resolve) => setTimeout(resolve, 100));
    throw new Error("Async error captured by Sentry");
  } catch (err) {
    next(err); // ✅ correct async handling
  }
});

app.get("/manual-error", (req, res) => {
  try {
    const data = null;
    data.property;
  } catch (err) {
    Sentry.captureException(err);
    res.status(500).json({ message: "Manual error captured" });
  }
});

app.get("/user-context", (req, res) => {
  // Request-scoped context (using withScope for v7+)
  Sentry.withScope((scope) => {
    scope.setUser({
      id: "12345",
      username: "testuser",
      email: "test@example.com",
    });

    scope.setTag("route", "user-context");
    scope.setContext("user_details", {
      role: "admin",
      loginTime: new Date().toISOString(),
    });

    scope.addBreadcrumb({
      category: "auth",
      message: "User accessed user-context",
      level: "info",
    });

    // Capture a message with this scope
    Sentry.captureMessage("User context test", "info");
  });

  res.json({ message: "User context attached to Sentry" });
});

app.get("/performance", async (req, res) => {
  await new Promise((r) => setTimeout(r, 500)); // simulate work
  await new Promise((r) => setTimeout(r, 300)); // simulate DB

  res.json({ message: "Performance test completed" });
});

/* ======================
   ERROR HANDLERS
   ====================== */

// Sentry error handler (must be first)
app.use(Sentry.Handlers.errorHandler());

// Final error handler (safe response)
app.use((err, req, res, next) => {
  res.status(500).json({
    message: "Internal Server Error",
  });
});

/* ======================
   SERVER
   ====================== */

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  if (!process.env.SENTRY_DSN) {
    console.log("⚠️  Warning: SENTRY_DSN not set. Sentry error tracking is disabled.");
    console.log("   Create a .env file with: SENTRY_DSN=your_dsn_here");
  } else {
    console.log("✅ Sentry initialized successfully");
  }
});

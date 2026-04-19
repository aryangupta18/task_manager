const express = require("express");
const path = require("path");

const tasksApi = require("./routes/api/tasks");

function createApp() {
  const app = express();

  app.disable("x-powered-by");

  app.use(express.json({ limit: "200kb" }));
  app.use(express.urlencoded({ extended: false }));

  app.use(express.static(path.join(__dirname, "..", "public")));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/tasks", tasksApi);

  // SPA fallback
  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(__dirname, "..", "public", "index.html"));
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = typeof err.status === "number" ? err.status : 500;
    const message = status >= 500 ? "Internal Server Error" : err.message;
    res.status(status).json({ ok: false, error: message });
  });

  return app;
}

module.exports = { createApp };


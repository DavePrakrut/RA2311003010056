const express = require("express");
const { Log } = require("../logging_middleware/logger");
const { initializeAuth } = require("../logging_middleware/auth");
const schedulerRoutes = require("../vehicle_maintenance_scheduler/routes");

const app = express();
app.use(express.json());

(async () => {
  const authResult = await initializeAuth();
  if (!authResult.success) {
    console.error("auth error:", authResult.error);
    console.log("continuing without token...");
  } else {
    console.log("authentication successful");
  }
})();

app.use("/", schedulerRoutes);

app.get("/docs", async (req, res) => {
  await Log("backend", "info", "route", "docs requested");

  res.type("html").send(`
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Backend API Docs</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 32px;
            background: #f6f8fb;
            color: #1f2937;
          }
          .card {
            max-width: 760px;
            margin: 0 auto;
            background: #fff;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 24px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
          }
          h1 {
            margin-top: 0;
          }
          ul {
            padding-left: 20px;
          }
          code {
            background: #eef2ff;
            padding: 2px 6px;
            border-radius: 4px;
          }
          .note {
            margin-top: 16px;
            color: #6b7280;
          }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Backend API Docs</h1>
          <p>These are the available endpoints in this backend.</p>
          <ul>
            <li><code>GET /health</code> - health check</li>
            <li><code>GET /schedule</code> - run maintenance scheduler</li>
          </ul>
          <p class="note">Notification APIs are described in <code>notification_system_design.md</code>.</p>
        </div>
      </body>
    </html>
  `);
});

app.get("/", (req, res) => {
  res.redirect("/docs");
});

app.get("/health", async (req, res) => {
  await Log("backend", "info", "route", "health check");
  res.json({ status: "ok" });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`server running on port ${PORT}`);
});

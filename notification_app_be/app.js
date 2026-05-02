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

app.get("/health", async (req, res) => {
  await Log("backend", "info", "route", "health check");
  res.json({ status: "ok" });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`server running on port ${PORT}`);
});

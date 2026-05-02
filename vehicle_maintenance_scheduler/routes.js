const express = require("express");
const { Log } = require("../logging_middleware/logger");
const { scheduleMaintenanceTasks } = require("./service");

const router = express.Router();

router.get("/schedule", async (req, res) => {
  try {
    await Log("backend", "info", "route", "schedule requested");
    const schedule = await scheduleMaintenanceTasks();
    res.json({
      success: true,
      schedule: schedule
    });
  } catch (error) {
    await Log("backend", "error", "route", `schedule error: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;

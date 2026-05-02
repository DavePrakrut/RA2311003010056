const axios = require("axios");
const config = require("../logging_middleware/config");
const { Log } = require("../logging_middleware/logger");
const { knapsack } = require("./scheduler");

async function fetchDepots() {
  try {
    await Log("backend", "info", "service", "fetching depots");
    const headers = {
      Authorization: `Bearer ${config.access_token}`
    };
    const response = await axios.get(
      `${config.BASE_URL}/depots`,
      { headers }
    );
    await Log("backend", "info", "service", "depots fetched successfully");
    return response.data;
  } catch (error) {
    await Log("backend", "error", "service", `failed to fetch depots: ${error.message}`);
    return [];
  }
}

async function fetchVehicles() {
  try {
    await Log("backend", "info", "service", "fetching vehicles");
    const headers = {
      Authorization: `Bearer ${config.access_token}`
    };
    const response = await axios.get(
      `${config.BASE_URL}/vehicles`,
      { headers }
    );
    await Log("backend", "info", "service", "vehicles fetched successfully");
    return response.data;
  } catch (error) {
    await Log("backend", "error", "service", `failed to fetch vehicles: ${error.message}`);
    return [];
  }
}

async function scheduleMaintenanceTasks() {
  try {
    await Log("backend", "info", "service", "starting maintenance scheduling");

    const depots = await fetchDepots();
    const vehicles = await fetchVehicles();

    const schedule = {};

    // For each depot, run knapsack on its tasks
    for (const depot of depots) {
      const tasks = depot.MaintenanceTasks || [];
      const mechanicHours = depot.MechanicHours || 0;

      if (tasks.length === 0 || mechanicHours === 0) {
        schedule[depot.DepotID] = [];
        continue;
      }

      const result = knapsack(tasks, mechanicHours);
      schedule[depot.DepotID] = result.selectedTasks;

      await Log(
        "backend",
        "info",
        "service",
        `scheduled ${result.selectedTasks.length} tasks for depot ${depot.DepotID}`
      );
    }

    await Log("backend", "info", "service", "maintenance scheduling completed successfully");
    return schedule;
  } catch (error) {
    await Log("backend", "error", "service", `scheduling error: ${error.message}`);
    return {};
  }
}

module.exports = {
  scheduleMaintenanceTasks,
  fetchDepots,
  fetchVehicles
};

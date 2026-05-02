// 0/1 Knapsack implementation for vehicle maintenance scheduling
function knapsack(tasks, maxHours) {
  const n = tasks.length;
  const dp = Array(maxHours + 1).fill(0);
  const selected = Array(maxHours + 1).fill(null).map(() => []);

  // Build DP table
  for (let i = 0; i < n; i++) {
    const task = tasks[i];
    for (let w = maxHours; w >= task.Duration; w--) {
      const newValue = dp[w - task.Duration] + task.Impact;
      if (newValue > dp[w]) {
        dp[w] = newValue;
        selected[w] = [...selected[w - task.Duration], task];
      }
    }
  }

  // Find best result
  let maxImpact = 0;
  let bestTasks = [];
  for (let w = 0; w <= maxHours; w++) {
    if (dp[w] > maxImpact) {
      maxImpact = dp[w];
      bestTasks = selected[w];
    }
  }

  return {
    selectedTasks: bestTasks,
    totalImpact: maxImpact,
    totalDuration: bestTasks.reduce((sum, task) => sum + task.Duration, 0)
  };
}

module.exports = { knapsack };

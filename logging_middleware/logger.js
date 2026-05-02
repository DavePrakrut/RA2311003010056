const axios = require("axios");
const config = require("./config");

async function Log(stack, level, packageName, message) {
  try {
    const payload = {
      stack: stack.toLowerCase(),
      level: level.toLowerCase(),
      package: packageName.toLowerCase(),
      message: message.toLowerCase()
    };

    const headers = {
      Authorization: `Bearer ${config.access_token}`
    };

    await axios.post(
      `${config.BASE_URL}/logs`,
      payload,
      { headers }
    );
  } catch (error) {
    // silently fail to avoid breaking main app
  }
}

module.exports = { Log };

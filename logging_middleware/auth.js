const axios = require("axios");
const config = require("./config");
const crypto = require("crypto");

function generateUUID(input) {
  const hash = crypto.createHash("sha256").update(input).digest("hex");
  const uuid = [
    hash.substring(0, 8),
    hash.substring(8, 12),
    hash.substring(12, 16),
    hash.substring(16, 20),
    hash.substring(20, 32)
  ].join("-");
  return uuid;
}

async function register() {
  try {
    const payload = {
      email: config.USER_EMAIL,
      name: config.USER_NAME,
      mobileNo: config.USER_MOBILE,
      githubUsername: config.USER_GITHUB,
      rollNo: config.USER_ROLL_NO,
      accessCode: config.USER_ACCESS_CODE
    };

    const response = await axios.post(
      `${config.BASE_URL}/register`,
      payload
    );

    config.clientID = response.data.clientID;
    config.clientSecret = response.data.clientSecret;

    return {
      success: true,
      clientID: config.clientID,
      clientSecret: config.clientSecret
    };
  } catch (error) {
    if (error.response && error.response.status === 409) {
      if (error.response.data && error.response.data.clientID && error.response.data.clientSecret) {
        config.clientID = error.response.data.clientID;
        config.clientSecret = error.response.data.clientSecret;
        return {
          success: true,
          clientID: config.clientID,
          clientSecret: config.clientSecret
        };
      }
      return {
        success: false,
        userExists: true,
        error: "user already exists, attempting direct auth"
      };
    }
    return {
      success: false,
      error: error.message
    };
  }
}

async function authenticate() {
  try {
    const clientID = config.clientID || generateUUID(config.USER_EMAIL);
    const clientSecret = config.clientSecret || generateUUID(config.USER_NAME);

    console.log(`auth attempt - clientID: ${clientID}, clientSecret: ${clientSecret}`);

    const payload = {
      email: config.USER_EMAIL,
      name: config.USER_NAME,
      rollNo: config.USER_ROLL_NO,
      accessCode: config.USER_ACCESS_CODE,
      clientID: clientID,
      clientSecret: clientSecret
    };

    const response = await axios.post(
      `${config.BASE_URL}/auth`,
      payload
    );

    config.access_token = response.data.access_token;

    return {
      success: true,
      access_token: config.access_token
    };
  } catch (error) {
    const errorDetails = error.response?.data || error.message;
    return {
      success: false,
      error: JSON.stringify(errorDetails)
    };
  }
}

async function initializeAuth() {
  const registerResult = await register();
  
  if (!registerResult.success && !registerResult.userExists) {
    return {
      success: false,
      error: `registration failed: ${registerResult.error}`
    };
  }

  if (registerResult.userExists) {
    config.clientID = config.clientID || generateUUID(config.USER_EMAIL);
    config.clientSecret = config.clientSecret || generateUUID(config.USER_NAME);
  }

  const authResult = await authenticate();
  if (!authResult.success) {
    return {
      success: false,
      error: `authentication failed: ${authResult.error}`
    };
  }

  return {
    success: true,
    message: "authentication successful"
  };
}

module.exports = {
  initializeAuth,
  register,
  authenticate
};

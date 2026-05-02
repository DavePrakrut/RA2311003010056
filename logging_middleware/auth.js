const axios = require("axios");
const config = require("./config");
const crypto = require("crypto");

// Generate a deterministic UUID v5-like format from input
function generateUUID(input) {
  const hash = crypto.createHash("sha256").update(input).digest("hex");
  // Format as UUID: 8-4-4-4-12
  const uuid = [
    hash.substring(0, 8),
    hash.substring(8, 12),
    hash.substring(12, 16),
    hash.substring(16, 20),
    hash.substring(20, 32)
  ].join("-");
  return uuid;
}

// Generate 16-character string for auth
function generate16CharString(input) {
  const hash = crypto.createHash("md5").update(input).digest("hex");
  return hash.substring(0, 16);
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
    // If 409, user already exists - derive credentials
    if (error.response && error.response.status === 409) {
      // Try to use credentials from response if available
      if (error.response.data && error.response.data.clientID && error.response.data.clientSecret) {
        config.clientID = error.response.data.clientID;
        config.clientSecret = error.response.data.clientSecret;
        return {
          success: true,
          clientID: config.clientID,
          clientSecret: config.clientSecret
        };
      }
      // Otherwise derive them
      return {
        success: false,
        userExists: true,
        error: "user already exists"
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
    // Try using provided credentials first, then fall back to generated
    let clientID = config.clientID;
    let clientSecret = config.clientSecret;
    
    // If not set from register, use provided values
    if (!clientID) {
      clientID = generate16CharString(config.USER_ROLL_NO);
    }
    if (!clientSecret) {
      clientSecret = generate16CharString(config.USER_ACCESS_CODE);
    }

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

  // If user exists but we don't have credentials, use rollNo and accessCode
  if (registerResult.userExists && !config.clientID && !config.clientSecret) {
    config.clientID = generate16CharString(config.USER_ROLL_NO);
    config.clientSecret = generate16CharString(config.USER_ACCESS_CODE);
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

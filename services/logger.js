// services/logger.js

function getTimestamp() {
  return new Date().toISOString();
}

function logInfo(message, context = {}) {
  console.log(JSON.stringify({
    timestamp: getTimestamp(),
    level: "INFO",
    message,
    ...context
  }));
}

function logError(message, err = null, context = {}) {
  console.error(JSON.stringify({
    timestamp: getTimestamp(),
    level: "ERROR",
    message,
    error: err ? err.message : null,
    stack: err ? err.stack : null,
    ...context
  }));
}

function logAlert(message, err = null, context = {}) {
  console.error(JSON.stringify({
    timestamp: getTimestamp(),
    level: "ALERT",
    message,
    error: err ? err.message : null,
    stack: err ? err.stack : null,
    ...context
  }));
}

module.exports = {
  logInfo,
  logError,
  logAlert
};

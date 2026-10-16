const EventEmitter = require("events");
const { logInfo } = require("./logger");

const emitter = new EventEmitter();

// Limit listeners warning threshold to avoid leak warnings for high subscriber counts
emitter.setMaxListeners(50);

module.exports = {
  /**
   * Publish an event to all subscribers.
   * @param {string} eventName - Name of the event (e.g. 'lead.created')
   * @param {object} payload - Event payload data
   */
  publish(eventName, payload = {}) {
    const correlationId = payload.correlationId || null;
    logInfo(`[EventBus] Publishing event: ${eventName}`, { eventName, correlationId });
    emitter.emit(eventName, payload);
  },

  /**
   * Subscribe to a specific event.
   * @param {string} eventName - Name of the event
   * @param {function} handler - Event callback function
   */
  subscribe(eventName, handler) {
    emitter.on(eventName, handler);
  }
};

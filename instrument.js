const Sentry = require("@sentry/node");

Sentry.init({
  dsn: "https://8f7a904ac54f4db942681b70c3a54da7@o4508923053735936.ingest.us.sentry.io/4510006440296448",
  // Setting this option to true will send default PII data to Sentry.
  // For example, automatic IP address collection on events
  sendDefaultPii: true,
});
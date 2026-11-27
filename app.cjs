// Entry point for CloudLinux Node.js Selector / Phusion Passenger.
// Passenger supplies the HTTP server and port; Express is exported directly.
const { app } = require('./dist/app.js');
const { initializeApplication, closeApplication } = require('./dist/bootstrap.js');

// Passenger does not execute dist/server.js, so initialize dependencies here.
// The promise is exposed for the app and does not create another HTTP listener.
app.locals.initialization = initializeApplication();
const shutdown = async () => { await closeApplication(); process.exit(0); };
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
module.exports = app;

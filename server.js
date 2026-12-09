// Starts the Worldbuilder server. All logic lives in src/server. No dependencies, Node 18+.
"use strict";

const { loadConfig } = require("./src/server/config");
const { createApp } = require("./src/server/app");

const config = loadConfig();
createApp(config).listen(config.port, config.host, () => {
  console.log(`Worldbuilder is running at http://localhost:${config.port}`);
  console.log(`Your worlds are saved in ${config.dirs.worlds}`);
});

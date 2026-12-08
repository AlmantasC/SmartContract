const { defineConfig } = require("vite");

module.exports = defineConfig({
  root: "frontend",
  server: {
	port: 5173,
  },
  build: {
	outDir: "../dist",
  },
});

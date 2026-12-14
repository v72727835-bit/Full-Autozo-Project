// PM2 process file:  pm2 start ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "crypto-analysis-mcp",
      script: "dist/index.js",
      node_args: "--env-file=.env",
      instances: 1,
      autorestart: true,
      max_memory_restart: "400M",
      env: { NODE_ENV: "production" },
    },
  ],
};

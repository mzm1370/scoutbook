/**
 * PM2 process file for Scoutbook local/dev.
 * Usage: pm2 start ecosystem.config.cjs
 *        pm2 restart scoutbook-api
 */
module.exports = {
  apps: [
    {
      name: 'scoutbook-api',
      cwd: '/home/meysam/projects/scoutbook',
      script: 'bash',
      args: '-c "pnpm --filter @scoutbook/api start:dev"',
      interpreter: 'none',
      autorestart: true,
      max_restarts: 20,
      min_uptime: '5s',
      env: {
        NODE_ENV: 'development',
      },
    },
    {
      name: 'scoutbook-web',
      cwd: '/home/meysam/projects/scoutbook',
      script: 'bash',
      args: '-c "pnpm --filter @scoutbook/web dev"',
      interpreter: 'none',
      autorestart: true,
      max_restarts: 20,
      min_uptime: '5s',
      env: {
        NODE_ENV: 'development',
      },
    },
  ],
};

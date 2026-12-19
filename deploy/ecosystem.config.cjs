// pm2 process for the API (which also serves the built site). Always points at the live release.
const APP_DIR = process.env.APP_DIR || `${process.env.HOME}/casa-fornella`;
module.exports = {
  apps: [{
    name: 'casa-fornella-web',
    cwd: `${APP_DIR}/current/server`,
    script: 'src/index.js',
    env_production: { NODE_ENV: 'production' },
    max_memory_restart: '450M',
    kill_timeout: 8000,
    time: true,
  }],
};

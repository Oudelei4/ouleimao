/**
 * PM2 Ecosystem 配置
 * AI接单广场 / 欧雷猫 — 阿里云生产环境
 *
 * 使用方式：
 *   pm2 start ecosystem.config.cjs --env production
 *   pm2 save && pm2 startup
 *
 * 注意：密钥/数据库 URL 绝不写在此文件中，全部从系统环境变量读取。
 * 在 /home/appuser/app 目录执行前，确保已 `source .env.production` 或
 * 通过 systemd EnvironmentFile / pm2 env 注入所有环境变量。
 */

module.exports = {
  apps: [
    {
      name: "api-server",
      // 直接运行编译产物，不走 pnpm（生产环境更稳定）
      script: "node",
      args: "--enable-source-maps artifacts/api-server/dist/index.mjs",
      cwd: "/home/appuser/app",

      // 进程数：单核服务器用 1，多核可改 "max"
      instances: 1,
      exec_mode: "fork",

      // 自动重启策略
      autorestart: true,
      watch: false,
      max_restarts: 10,
      restart_delay: 3000,
      min_uptime: "10s",

      // 内存限制（超出则自动重启）
      max_memory_restart: "1G",

      // 日志
      error_file: "/home/appuser/logs/api-err.log",
      out_file: "/home/appuser/logs/api-out.log",
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",

      // 生产环境变量（只设非密钥固定量，密钥从系统环境继承）
      env_production: {
        NODE_ENV: "production",
        PORT: "8080",
        // BASE_PATH, DATABASE_URL, SESSION_SECRET 等密钥变量
        // 必须提前 export 到 shell 环境，此处不写
      },
    },
  ],
};

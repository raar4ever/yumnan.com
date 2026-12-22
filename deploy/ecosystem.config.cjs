module.exports = {
  apps: [
    {
      name: "yumnan-frontend",
      cwd: "/var/www/yumnan/frontend",
      script: "npm",
      args: "start",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        NEXT_PUBLIC_API_URL: "https://api.yumnan.com/api/v1",
        NEXT_PUBLIC_APP_URL: "https://yumnan.com",
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
    },
    {
      name: "yumnan-queue",
      cwd: "/var/www/yumnan/backend",
      script: "artisan",
      interpreter: "php",
      args: "queue:work --sleep=3 --tries=3 --max-time=3600",
      autorestart: true,
    },
  ],
};

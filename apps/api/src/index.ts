/**
 * This file does ONE thing: start the HTTP server.
 * All app configuration lives in app.ts.
 * This separation makes app.ts testable without binding to a port.
 */
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';

async function startServer() {
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(`
🚀 TaskFlow API is running
─────────────────────────────────────
Environment : ${env.NODE_ENV}
Port        : ${env.PORT}
Health Check: http://localhost:${env.PORT}/api/v1/health
─────────────────────────────────────
    `);
  });

  // ─── Graceful Shutdown ─────────────────────────────────────────────────
  /**
   * Why handle SIGTERM and SIGINT?
   *
   * When Kubernetes, Docker, or Railway stops your container, they send
   * SIGTERM first, then wait, then force-kill with SIGKILL.
   *
   * If you ignore SIGTERM, in-flight requests are killed mid-processing.
   * A user's task creation might be half-written to the database.
   *
   * Graceful shutdown: stop accepting new connections, finish existing
   * requests, then exit cleanly.
   */
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT')); // Ctrl+C

  async function gracefulShutdown(signal: string) {
    console.log(`\n${signal} received. Shutting down gracefully...`);

    server.close(async () => {
      console.log('HTTP server closed.');

      await prisma.$disconnect();
      console.log('Database connection closed.');

      process.exit(0);
    });
  }
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
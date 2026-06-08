import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';

export const healthRouter = Router();

/**
 * Health check endpoint.
 *
 * Why does this exist?
 *
 * Deployment platforms (Railway, Render, AWS ECS, Kubernetes)
 * ping this endpoint to determine if your service is healthy.
 * If it returns non-200, the platform restarts the container.
 *
 * A REAL health check verifies the database connection, not just
 * that the process is alive. A server that can't reach its database
 * is unhealthy even if the Express process is running.
 */
healthRouter.get('/health', async (req: Request, res: Response) => {
  try {
    // Verify database connectivity with a lightweight query
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
        database: 'connected',
      },
    });
  } catch (error) {
    // Server is running but database is unreachable — this is unhealthy
    res.status(503).json({
      success: false,
      data: {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
      },
    });
  }
});
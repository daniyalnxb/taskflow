import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import type { RegisterInput, LoginInput } from '../schemas/auth.schema';

/**
 * Cookie configuration for the refresh token.
 *
 * httpOnly: true   — JavaScript CANNOT read this cookie. XSS-safe.
 * secure: true     — Only sent over HTTPS (in production)
 * sameSite: 'lax'  — Sent on same-site requests + top-level navigations.
 *                    Prevents CSRF attacks while allowing normal usage.
 * maxAge           — How long the cookie lives (7 days in ms)
 * path: '/api/v1/auth' — Cookie ONLY sent to auth endpoints, not every request
 */
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: '/api/v1/auth',
};

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const input = req.body as RegisterInput;
      const result = await authService.register(input);

      // Set refresh token as httpOnly cookie
      res.cookie('refreshToken', result.tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

      res.status(201).json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.tokens.accessToken,
          expiresIn: result.tokens.expiresIn,
        },
      });
    } catch (error) {
      next(error); // Pass to global error handler
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const input = req.body as LoginInput;
      const result = await authService.login(input);

      res.cookie('refreshToken', result.tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

      res.status(200).json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.tokens.accessToken,
          expiresIn: result.tokens.expiresIn,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const rawToken = req.cookies.refreshToken as string;

      if (!rawToken) {
        res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'No refresh token provided' },
        });
        return;
      }

      const tokens = await authService.refresh(rawToken);

      // Rotate: set the new refresh token cookie
      res.cookie('refreshToken', tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

      res.status(200).json({
        success: true,
        data: {
          accessToken: tokens.accessToken,
          expiresIn: tokens.expiresIn,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const rawToken = req.cookies.refreshToken as string;

      if (rawToken) {
        await authService.logout(rawToken);
      }

      // Clear the cookie regardless
      res.clearCookie('refreshToken', {
        path: '/api/v1/auth',
      });

      res.status(200).json({
        success: true,
        data: { message: 'Logged out successfully' },
      });
    } catch (error) {
      next(error);
    }
  }

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      // req.user is set by the authenticate middleware
      const user = await authService.getMe(req.user!.sub);

      res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();

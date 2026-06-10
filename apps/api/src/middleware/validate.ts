import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

/**
 * Middleware factory — returns a middleware function.
 *
 * Usage:
 *   router.post('/register', validate(registerSchema), controller.register)
 *
 * Why validate req as a whole object (body + cookies + params)?
 * Because some endpoints need to validate cookies (refresh token),
 * some need URL params (:teamId), some need query strings.
 * One validate() handles all cases.
 */
export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    /**
     * schema.parse() throws a ZodError if validation fails.
     * Our global errorHandler catches ZodError and returns:
     * { success: false, error: { code: "VALIDATION_ERROR", details: [...] } }
     *
     * We validate the entire req object so the schema can access
     * req.body, req.params, req.query, and req.cookies.
     */
    schema.parse({
      body: req.body,
      params: req.params,
      query: req.query,
      cookies: req.cookies,
    });

    next();
  };
}

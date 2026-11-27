import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

type ValidationSource = 'body' | 'params' | 'query';

const validate = (schema: ZodType, source: ValidationSource): RequestHandler => (req, res, next) => {
  const parsed = schema.safeParse(req[source]);
  if (!parsed.success) return res.status(400).json({ success: false, message: 'La solicitud contiene campos inválidos.', errors: parsed.error.issues.map((issue) => ({ field: issue.path.length ? `${source}.${issue.path.join('.')}` : source, code: issue.code, message: issue.message })) });
  if (source !== 'query') req[source] = parsed.data;
  next();
};

export const validateBody = (schema: ZodType): RequestHandler => validate(schema, 'body');
export const validateParams = (schema: ZodType): RequestHandler => validate(schema, 'params');
export const validateQuery = (schema: ZodType): RequestHandler => validate(schema, 'query');

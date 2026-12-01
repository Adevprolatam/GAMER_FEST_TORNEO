import type { ErrorRequestHandler } from 'express';
import { logger } from '../config/logger.config.js';

export const errorMiddleware: ErrorRequestHandler = (error, _req, res, next) => {
  void next;

  if (error?.name === 'ZodError') {
    const errors = error.issues.map((issue: { path: (string | number)[]; code: string; message: string }) => ({
      field: issue.path.length ? issue.path.join('.') : 'body',
      code: issue.code,
      message: issue.message,
    }));

    logger.warn({ validationFields: errors.map((item: { field: string }) => item.field) }, 'validation failed');
    return res.status(400).json({
      success: false,
      message: 'La solicitud contiene campos inválidos.',
      errors,
    });
  }

  logger.error({ err: error }, 'request failed');
  const status = error?.statusCode ?? 500;
  const message = status === 500 ? 'Error interno del servidor' : error.message;
  return res.status(status).json({ success: false, message, ...(error?.details !== undefined ? { details: error.details } : {}) });
};

import fs from 'node:fs';
import dotenv from 'dotenv';
import { z } from 'zod';

const defaultEnvPath = process.env.NODE_ENV === 'production' && fs.existsSync('.env') ? '.env' : '.env.local';
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? defaultEnvPath });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  APP_BASE_PATH: z.string().default('/backend').transform((value) => { const normalized = value.trim(); if (!normalized || normalized === '/') return ''; return `/${normalized.replace(/^\/+|\/+$/g, '')}`; }),
  MARIADB_API_URL: z.string().url().default('http://localhost:4000/api/v1/internal'),
  MARIADB_API_KEY: z.string().min(16).optional(),
  MONGODB_URI: z.string().url().optional(),
  MONGODB_DATABASE: z.string().default('GamerFest'),
  MONGODB_FAMILY: z.enum(['4', '6']).default('4'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default('GamerFest'),
  JWT_ACCESS_SECRET: z.string().min(32).optional(),
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  JWT_ISSUER: z.string().default('gamerfest'),
  JWT_AUDIENCE: z.string().default('gamerfest-app'),
  ADMIN_FIRST_NAME: z.string().optional(), ADMIN_LAST_NAME: z.string().optional(), ADMIN_USERNAME: z.string().optional(), ADMIN_EMAIL: z.string().email().optional(), ADMIN_PASSWORD: z.string().optional(),
  SERVICE_API_KEY: z.string().min(16).optional(),
  JUDGE_REGISTRATION_CODE: z.string().min(1).optional(),
});

export const env = schema.parse(process.env);
export const corsOrigins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);

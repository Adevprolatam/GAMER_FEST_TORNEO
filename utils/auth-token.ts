import crypto from 'node:crypto'; import jwt, { type SignOptions } from 'jsonwebtoken'; import { env } from '../config/env.config.js'; import type { Role } from '../enums/roles.js';
function secrets(){if(!env.JWT_ACCESS_SECRET||!env.JWT_REFRESH_SECRET)throw new Error('Secretos JWT no configurados.');return {access:env.JWT_ACCESS_SECRET,refresh:env.JWT_REFRESH_SECRET};}
export function signAccess(userId:string,role:Role,sessionId:string){const s=secrets();return jwt.sign({sub:userId,role,sessionId,type:'access'},s.access,{expiresIn:env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],issuer:env.JWT_ISSUER,audience:env.JWT_AUDIENCE});}
export function signRefresh(userId:string,sessionId:string){const s=secrets();return jwt.sign({sub:userId,sessionId,type:'refresh'},s.refresh,{expiresIn:env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],issuer:env.JWT_ISSUER,audience:env.JWT_AUDIENCE});}
export function verifyAccess(token:string){const s=secrets();return jwt.verify(token,s.access,{issuer:env.JWT_ISSUER,audience:env.JWT_AUDIENCE}) as {sub:string;role:Role;sessionId:string;type:string};}
export function verifyRefresh(token:string){const s=secrets();return jwt.verify(token,s.refresh,{issuer:env.JWT_ISSUER,audience:env.JWT_AUDIENCE}) as {sub:string;sessionId:string;type:string};}
export const hashToken=(token:string)=>crypto.createHash('sha256').update(token).digest('hex');

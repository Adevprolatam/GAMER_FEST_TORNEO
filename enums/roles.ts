export const ROLES=['ADMIN','JUDGE'] as const; export type Role=typeof ROLES[number]; export const USER_STATUSES=['ACTIVE','INACTIVE','SUSPENDED'] as const;

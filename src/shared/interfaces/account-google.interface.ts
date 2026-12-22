import { Account } from 'generated/prisma/client';

export interface IAccountGoogle {
  account?: Account;
  accessToken?: string;
  refreshToken?: string;
  isPasswordSet?: boolean;
  authError?: string;
}

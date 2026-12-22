import { Request } from 'express';

import { IAccountRequest } from './account.interface';

export interface RequestWithUserLocal extends Request {
  user: IAccountRequest;
}

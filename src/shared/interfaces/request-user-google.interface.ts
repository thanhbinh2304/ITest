import { Request } from 'express';

import { IAccountGoogle } from './account-google.interface';

export interface RequestWithAccountGoogle extends Request {
  user: IAccountGoogle;
}

import { Controller } from '@nestjs/common';

import { PartService } from '../services/part.service';

@Controller('parts')
export class PartController {
  constructor(private readonly partService: PartService) {}
}

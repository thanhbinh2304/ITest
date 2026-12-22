import { Module } from '@nestjs/common';

import { PartService } from './services/part.service';
import { PartController } from './controllers/part.controller';
import { PartRepository } from './repositories/part.repository';

@Module({
  controllers: [PartController],
  providers: [PartService, PartRepository],
  exports: [PartService]
})
export class PartModule {}

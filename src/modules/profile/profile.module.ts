import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { ProfileService } from './services/profile.service';
import { ProfileController } from './controller/profile.controller';
import { ProfileRepository } from './repositories/profile.repository';

@Module({
  imports: [HttpModule],
  controllers: [ProfileController],
  providers: [ProfileService, ProfileRepository],
  exports: [ProfileService]
})
export class ProfileModule {}

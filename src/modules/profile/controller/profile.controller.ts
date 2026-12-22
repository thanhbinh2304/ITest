import { Body, Controller, Get, Put } from '@nestjs/common';
import { User } from 'common/decorators';
import { IAccountRequest } from 'shared/interfaces';
import { ApiBearerAuth, ApiOkResponse, ApiOperation } from '@nestjs/swagger';

import { ProfileService } from '../services/profile.service';
import { GetProfileDto, UpdateProfileDto } from '../dtos';

@ApiBearerAuth()
@Controller('profiles')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiOkResponse({ type: GetProfileDto })
  async getProfile(@User() account: IAccountRequest) {
    return await this.profileService.getProfileByAccountId(account.accountId);
  }

  @Put('')
  async update(@Body() dto: UpdateProfileDto, @User() account: IAccountRequest) {
    return await this.profileService.updateByAccountId(account.accountId, dto);
  }
}

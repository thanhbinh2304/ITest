import { UserRole } from 'common/enums';
import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Public, ResponseMessage, Roles } from 'common/decorators';
import { SwaggerDoc } from 'common/swagger';

import { SettingService } from '../services/setting.service';
import { UpdateSettingDto } from '../dtos';

@ApiBearerAuth()
@Controller('settings')
export class SettingController {
  constructor(private readonly settingService: SettingService) {}

  @SwaggerDoc({
    summary: 'Get Setting',
    description: 'Get current setting with signed URLs for logo, background image, and audio test',
    status: 200
  })
  @Public() // trang chủ (chưa đăng nhập) cần ảnh nền
  @Get()
  @ResponseMessage('Lấy cấu hình thành công')
  async getSetting() {
    return this.settingService.getSetting();
  }

  @SwaggerDoc({
    summary: 'Update Setting',
    description: 'Update setting URLs (logo, background image, audio test) from client-provided links.',
    bodyType: UpdateSettingDto,
    status: 200
  })
  @Roles(UserRole.ADMIN)
  @Put('')
  @ResponseMessage('Cập nhật cấu hình thành công')
  async updateSetting(@Body() dto: UpdateSettingDto) {
    return this.settingService.updateSetting(dto);
  }
}

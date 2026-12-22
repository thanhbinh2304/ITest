import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { SwaggerDoc } from 'common/swagger';
import { ResponseMessage, Roles } from 'common/decorators';

import { FraudDetailService } from '../services/fraud-detail.service';
import { FraudDetailSearchDto } from '../dtos';

@ApiBearerAuth()
@Controller('fraud-details')
export class FraudDetailController {
  constructor(private readonly fraudDetailService: FraudDetailService) {}

  @SwaggerDoc({
    summary: 'Get fraud details',
    description: 'Retrieve fraud details with pagination and filter by examSessionId or studentCode.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'examSessionId', required: false, type: String })
  @ApiQuery({ name: 'studentCode', required: false, type: String })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order by occurredAt (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get('')
  @ResponseMessage('Get fraud details successfully')
  async findAll(@Query() query: FraudDetailSearchDto) {
    return await this.fraudDetailService.findAll(query);
  }

  @SwaggerDoc({
    summary: 'Get fraud detail by id',
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get(':fraudDetailId')
  @ResponseMessage('Get fraud detail successfully')
  async findById(@Param('fraudDetailId') fraudDetailId: string) {
    return await this.fraudDetailService.findById(fraudDetailId);
  }
}

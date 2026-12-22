import { UserRole } from 'common/enums';
import { Body, Controller, Delete, Get, Param, Post, Put, UseInterceptors } from '@nestjs/common';
import { SwaggerDoc } from 'common/swagger';
import { TrimInterceptor } from 'common/interceptors';
import { ResponseMessage, Roles } from 'common/decorators';

import { RoleService } from '../services/role.service';
import { CreateRoleDto, UpdateRoleDto } from '../dtos';

// @ApiBearerAuth()
@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @SwaggerDoc({
    summary: 'Get All Roles',
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get()
  @ResponseMessage('Lấy danh sách quyền thành công')
  async getAll() {
    return this.roleService.findAll();
  }

  @SwaggerDoc({
    summary: 'Create Role',
    bodyType: CreateRoleDto,
    status: 201
  })
  @Post('')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(new TrimInterceptor())
  @ResponseMessage('Tạo quyền thành công')
  async create(@Body() dto: CreateRoleDto) {
    return this.roleService.create(dto);
  }

  @SwaggerDoc({
    summary: 'Update Role',
    bodyType: UpdateRoleDto,
    status: 200
  })
  @Roles(UserRole.ADMIN)
  @Put(':roleId')
  @UseInterceptors(new TrimInterceptor())
  @ResponseMessage('Sửa quyền thành công')
  async update(@Param('roleId') roleId: string, @Body() dto: UpdateRoleDto) {
    return this.roleService.updateById(roleId, dto);
  }

  @SwaggerDoc({
    summary: 'Delete Role',
    status: 200
  })
  @Roles(UserRole.ADMIN)
  @Delete(':roleId')
  @ResponseMessage('Xóa thành công')
  async softDelete(@Param('roleId') roleId: string) {
    return this.roleService.softDelete(roleId);
  }
}

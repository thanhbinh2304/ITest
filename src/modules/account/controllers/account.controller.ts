import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { AuditLog, ResponseMessage, Roles, User } from 'common/decorators';
import { IAccountRequest } from 'shared/interfaces';
import { SwaggerDoc } from 'common/swagger';
import { ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SortOrder, UserRole } from 'common/enums';
import { BaseSortBy } from 'common/enums/sort-by.enum';
import { AccountType } from 'generated/prisma/enums';

import { AccountService } from '../services/account.service';
import { UpdatePasswordDto } from '../dtos/update-password.dto';
import { ChangePasswordDto } from '../dtos/change-password.dto';
import { ChangeAccountStatusDto } from '../dtos/change-status.dto';
import {
  AccountSearchDto,
  CreateAccountLocalBulkDto,
  CreateAccountLocalDto,
  UpdatePasswordInExamSessionDto
} from '../dtos';

@ApiBearerAuth()
@Controller('accounts')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}
  @SwaggerDoc({
    summary: 'Get All Accounts',
    description:
      'Retrieve accounts with pagination, sorting, and optional search by username, email, type or roleName.',
    status: 200
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'search', required: false, type: String, example: 'admin' })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: SortOrder,
    description: 'Sort order (desc or asc). Also accepts legacy values: 0 = desc, 1 = asc.',
    example: SortOrder.DESC
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: BaseSortBy,
    description: 'Sort field for accounts.'
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: AccountType,
    description: 'Filter accounts by type (e.g. LOCAL, GOOGLE).'
  })
  @ApiQuery({
    name: 'roleName',
    required: false,
    type: String,
    description: 'Filter accounts by role name.'
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Get()
  @ResponseMessage('Lấy danh sách tài khoản thành công')
  async getAll(@Query() query: AccountSearchDto) {
    return this.accountService.findAll(query);
  }

  @SwaggerDoc({
    summary: 'Create Account',
    bodyType: CreateAccountLocalDto,
    status: 201
  })
  @Post('')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @AuditLog({ entityName: 'Account', action: 'CREATE' })
  @ResponseMessage('Tạo tài khoản thành công')
  async create(@User() account: IAccountRequest, @Body() dto: CreateAccountLocalDto) {
    return this.accountService.createByLocal(account, dto);
  }

  @SwaggerDoc({
    summary: 'Create Accounts',
    bodyType: CreateAccountLocalBulkDto,
    status: 201
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('bulk')
  @ResponseMessage('Tạo danh sách tài khoản thành công')
  async createMany(@Body() dto: CreateAccountLocalBulkDto) {
    return this.accountService.createManyByLocalSameRole(dto);
  }

  // Đặt sau 'bulk' để đường dẫn /accounts/bulk không bị khớp nhầm vào :examSessionId
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post(':examSessionId')
  @ResponseMessage('Tạo tài khoản thành công')
  async createInExamSession(
    @User() account: IAccountRequest,
    @Param('examSessionId') examSessionId: string,
    @Body() dto: CreateAccountLocalDto
  ) {
    return this.accountService.createByLocal(account, dto, examSessionId);
  }

  @SwaggerDoc({
    summary: 'Update Password',
    description: 'Update the password for the Google login account.',
    bodyType: UpdatePasswordDto,
    status: 200
  })
  @Patch('password')
  @ResponseMessage('Cập nhật mật khẩu thành công')
  async updatePassword(@User() account: IAccountRequest, @Body() passwordDto: UpdatePasswordDto) {
    return this.accountService.updatePassword(account.accountId, passwordDto);
  }

  @SwaggerDoc({
    summary: 'Update Password In ExamSession',
    bodyType: UpdatePasswordInExamSessionDto,
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Patch(':examSessionId/password')
  @ResponseMessage('Cập nhật mật khẩu thành công')
  async updatePasswordInExamSession(
    @User() account: IAccountRequest,
    @Param('examSessionId') examSessionId: string,
    @Body() dto: UpdatePasswordInExamSessionDto
  ) {
    return this.accountService.updatePasswrodInExamSession(account.accountId, examSessionId, dto.studentAccountId, dto);
  }

  @SwaggerDoc({
    summary: 'Change Password',
    bodyType: ChangePasswordDto,
    status: 200
  })
  @Patch('change-password')
  @ResponseMessage('Đổi mật khẩu thành công')
  async changePassword(@User() account: IAccountRequest, @Body() passwordDto: ChangePasswordDto) {
    return this.accountService.changePassword(account.accountId, passwordDto);
  }

  @SwaggerDoc({
    summary: 'Delete Account',
    status: 200
  })
  @Roles(UserRole.ADMIN)
  @Delete(':accountId')
  @AuditLog({ entityName: 'Account', action: 'Delete', entityIdParam: 'accountId' })
  @ResponseMessage('Xóa thành công')
  async softDelete(@User() account: IAccountRequest, @Param('accountId') accountId: string) {
    return this.accountService.softDelete(accountId, account.accountId);
  }

  @SwaggerDoc({
    summary: 'Change Status',
    bodyType: ChangeAccountStatusDto,
    status: 200
  })
  @Roles(UserRole.ADMIN)
  @Patch(':accountId/status')
  @ResponseMessage('Đổi trạng thái thành công')
  async changeStatus(
    @User() account: IAccountRequest,
    @Param('accountId') accountId: string,
    @Body() dto: ChangeAccountStatusDto
  ) {
    return this.accountService.changeStatus(accountId, dto.status, account.accountId);
  }
}

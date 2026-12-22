import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Role } from 'generated/prisma/client';

import { CreateRoleDto, UpdateRoleDto } from '../dtos';

@Injectable()
export class RoleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateRoleDto): Promise<Role> {
    return await this.prisma.role.create({ data });
  }

  async updateById(roleId: string, data: UpdateRoleDto): Promise<Role | null> {
    return await this.prisma.role.update({ where: { roleId }, data });
  }

  async findById(roleId: string): Promise<Role | null> {
    return await this.prisma.role.findUnique({ where: { roleId } });
  }

  async findAll(): Promise<Role[]> {
    return await this.prisma.role.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' }
    });
  }

  async softDelete(roleId: string): Promise<Role> {
    return this.prisma.role.update({
      where: { roleId },
      data: { deletedAt: new Date() }
    });
  }

  async findRoleIdByName(roleName: string): Promise<string | null> {
    const role = await this.prisma.role.findUnique({
      where: { roleName }
    });
    // Vai trò đã xóa mềm không được dùng để tạo tài khoản mới
    return role && !role.deletedAt ? role.roleId : null; // Trả về ID nếu tìm thấy, ngược lại trả null
  }

  async findRoleNameByRoleId(roleId): Promise<string | null> {
    const role = await this.prisma.role.findUnique({
      where: { roleId }
    });
    return role ? role.roleName : null;
  }
}

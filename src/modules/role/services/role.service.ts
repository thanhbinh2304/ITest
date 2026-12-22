import { Injectable, NotFoundException } from '@nestjs/common';

import { RoleRepository } from '../repositories/role.repository';
import { CreateRoleDto, UpdateRoleDto } from '../dtos';

@Injectable()
export class RoleService {
  constructor(private readonly roleRepo: RoleRepository) {}

  async create(roleDto: CreateRoleDto) {
    return await this.roleRepo.create(roleDto);
  }

  async updateById(roleId: string, roleDto: UpdateRoleDto) {
    return await this.roleRepo.updateById(roleId, roleDto);
  }

  async softDelete(roleId: string) {
    return await this.roleRepo.softDelete(roleId);
  }

  async findAll() {
    return await this.roleRepo.findAll();
  }

  async getRoleIdByNameOrThrow(roleName: string) {
    const roleId = await this.roleRepo.findRoleIdByName(roleName);
    if (!roleId) {
      throw new NotFoundException(`Quyền ${roleName} không tồn tại`);
    }
    return roleId;
  }

  async findRoleIdByName(roleName: string) {
    return await this.roleRepo.findRoleIdByName(roleName);
  }

  async getRoleNameByRoleId(roleId: string) {
    return await this.roleRepo.findRoleNameByRoleId(roleId);
  }

  async getRoleByIdOrThrow(roleId: string) {
    const role = await this.roleRepo.findById(roleId);
    if (!role) throw new NotFoundException('Quyền không tồn tại');
    return role;
  }
}

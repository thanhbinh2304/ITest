import { Test, TestingModule } from '@nestjs/testing';
import { Role } from 'generated/prisma/client';
import { RoleController } from 'modules/role/controllers/role.controller';
import { RoleService } from 'modules/role/services/role.service';
import { CreateRoleDto, UpdateRoleDto } from 'modules/role/dtos';

describe('RoleController', () => {
  let controller: RoleController;
  let service: RoleService;

  const mockRoleService = {
    create: jest.fn(),
    updateById: jest.fn(),
    softDelete: jest.fn()
  };

  const mockRole: Role = {
    roleId: 'role-123',
    roleName: 'STUDENT',
    description: 'Vai trò sinh viên',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    deletedAt: null
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RoleController],
      providers: [
        {
          provide: RoleService,
          useValue: mockRoleService
        }
      ]
    }).compile();

    controller = module.get<RoleController>(RoleController);
    service = module.get<RoleService>(RoleService);

    jest.clearAllMocks();
  });

  // ============================================
  // SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(controller).toBeDefined();
      expect(service).toBeDefined();
    });
  });

  // ============================================
  // CREATE
  // ============================================
  describe('create', () => {
    it('should create role successfully', async () => {
      const createRoleDto: CreateRoleDto = {
        roleName: 'ADMIN',
        description: 'Vai trò quản trị viên'
      };

      mockRoleService.create.mockResolvedValue({
        ...mockRole,
        roleId: 'role-456',
        roleName: 'ADMIN',
        description: 'Vai trò quản trị viên'
      });

      const result = await controller.create(createRoleDto);

      expect(result).toBeDefined();
      expect(result.roleName).toBe('ADMIN');
      expect(service.create).toHaveBeenCalledWith(createRoleDto);
      expect(service.create).toHaveBeenCalledTimes(1);
    });

    it('should return created role with all properties', async () => {
      const createRoleDto: CreateRoleDto = {
        roleName: 'TEACHER',
        description: 'Vai trò giáo viên'
      };
      const createdRole = {
        ...mockRole,
        roleId: 'role-789',
        roleName: 'TEACHER',
        description: 'Vai trò giáo viên'
      };

      mockRoleService.create.mockResolvedValue(createdRole);

      const result = await controller.create(createRoleDto);

      expect(result.roleId).toBeDefined();
      expect(result.roleName).toBe('TEACHER');
      expect(result.description).toBe('Vai trò giáo viên');
    });

    it('should handle errors when creating role', async () => {
      const createRoleDto: CreateRoleDto = {
        roleName: 'ADMIN'
      };
      const error = new Error('Failed to create role');

      mockRoleService.create.mockRejectedValue(error);

      await expect(controller.create(createRoleDto)).rejects.toThrow('Failed to create role');
    });
  });

  // ============================================
  // UPDATE
  // ============================================
  describe('updateById', () => {
    it('should update role successfully', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        description: 'Updated description'
      };
      const updatedRole = { ...mockRole, description: 'Updated description' };

      mockRoleService.updateById.mockResolvedValue(updatedRole);

      const result = await controller.update(roleId, updateRoleDto);

      expect(result).toEqual(updatedRole);
      expect(service.updateById).toHaveBeenCalledWith(roleId, updateRoleDto);
      expect(service.updateById).toHaveBeenCalledTimes(1);
    });

    it('should return updated role with modified fields', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        roleName: 'ADMIN'
      };
      const updatedRole = { ...mockRole, roleName: 'ADMIN' };

      mockRoleService.updateById.mockResolvedValue(updatedRole);

      const result = await controller.update(roleId, updateRoleDto);

      expect(result).not.toBeNull();
      expect(result?.roleName).toBe('ADMIN');
      expect(result?.roleId).toBe('role-123');
    });

    it('should handle not found error when updating', async () => {
      const roleId = 'non-existent-id';
      const updateRoleDto: UpdateRoleDto = {
        description: 'Updated'
      };
      const error = new Error('Role not found');

      mockRoleService.updateById.mockRejectedValue(error);

      await expect(controller.update(roleId, updateRoleDto)).rejects.toThrow('Role not found');
    });

    it('should handle errors when updating role', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        roleName: 'Updated'
      };
      const error = new Error('Database connection failed');

      mockRoleService.updateById.mockRejectedValue(error);

      await expect(controller.update(roleId, updateRoleDto)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete role successfully', async () => {
      const roleId = 'role-123';
      const deletedRole = { ...mockRole, deletedAt: new Date() };

      mockRoleService.softDelete.mockResolvedValue(deletedRole);

      const result = await controller.softDelete(roleId);

      expect(result).toEqual(deletedRole);
      expect(service.softDelete).toHaveBeenCalledWith(roleId);
      expect(service.softDelete).toHaveBeenCalledTimes(1);
    });

    it('should return role with deletedAt set', async () => {
      const roleId = 'role-123';
      const deletedRole = { ...mockRole, deletedAt: new Date() };

      mockRoleService.softDelete.mockResolvedValue(deletedRole);

      const result = await controller.softDelete(roleId);

      expect(result.deletedAt).toBeDefined();
      expect(result.deletedAt).toBeInstanceOf(Date);
      expect(result.roleId).toBe('role-123');
    });

    it('should handle not found error when soft deleting', async () => {
      const roleId = 'non-existent-id';
      const error = new Error('Role not found');

      mockRoleService.softDelete.mockRejectedValue(error);

      await expect(controller.softDelete(roleId)).rejects.toThrow('Role not found');
    });

    it('should handle errors when soft deleting role', async () => {
      const roleId = 'role-123';
      const error = new Error('Database error');

      mockRoleService.softDelete.mockRejectedValue(error);

      await expect(controller.softDelete(roleId)).rejects.toThrow('Database error');
    });
  });
});

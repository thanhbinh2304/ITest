import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Role } from 'generated/prisma/client';
import { RoleService } from 'modules/role/services/role.service';
import { RoleRepository } from 'modules/role/repositories/role.repository';
import { CreateRoleDto, UpdateRoleDto } from 'modules/role/dtos';

describe('RoleService', () => {
  let service: RoleService;
  let repository: RoleRepository;

  const mockRoleRepository = {
    create: jest.fn(),
    updateById: jest.fn(),
    softDelete: jest.fn(),
    findRoleIdByName: jest.fn()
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
      providers: [
        RoleService,
        {
          provide: RoleRepository,
          useValue: mockRoleRepository
        }
      ]
    }).compile();

    service = module.get<RoleService>(RoleService);
    repository = module.get<RoleRepository>(RoleRepository);

    jest.clearAllMocks();
  });

  // ============================================
  // SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
      expect(repository).toBeDefined();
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

      mockRoleRepository.create.mockResolvedValue({
        ...mockRole,
        roleId: 'role-456',
        roleName: 'ADMIN',
        description: 'Vai trò quản trị viên'
      });

      const result = await service.create(createRoleDto);

      expect(result).toBeDefined();
      expect(result.roleName).toBe('ADMIN');
      expect(mockRoleRepository.create).toHaveBeenCalledWith(createRoleDto);
      expect(mockRoleRepository.create).toHaveBeenCalledTimes(1);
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

      mockRoleRepository.create.mockResolvedValue(createdRole);

      const result = await service.create(createRoleDto);

      expect(result.roleId).toBeDefined();
      expect(result.roleName).toBe('TEACHER');
      expect(result.description).toBe('Vai trò giáo viên');
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });

    it('should handle repository errors when creating', async () => {
      const createRoleDto: CreateRoleDto = {
        roleName: 'ADMIN'
      };
      const error = new Error('Database error');

      mockRoleRepository.create.mockRejectedValue(error);

      await expect(service.create(createRoleDto)).rejects.toThrow('Database error');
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

      mockRoleRepository.updateById.mockResolvedValue(updatedRole);

      const result = await service.updateById(roleId, updateRoleDto);

      expect(result).toEqual(updatedRole);
      expect(mockRoleRepository.updateById).toHaveBeenCalledWith(roleId, updateRoleDto);
      expect(mockRoleRepository.updateById).toHaveBeenCalledTimes(1);
    });

    it('should update only specified fields', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        roleName: 'ADMIN'
      };
      const updatedRole = { ...mockRole, roleName: 'ADMIN' };

      mockRoleRepository.updateById.mockResolvedValue(updatedRole);

      const result = await service.updateById(roleId, updateRoleDto);

      expect(result).not.toBeNull();
      expect(result?.roleName).toBe('ADMIN');
      expect(mockRoleRepository.updateById).toHaveBeenCalledWith(roleId, updateRoleDto);
    });

    it('should handle not found error when updating', async () => {
      const roleId = 'non-existent-id';
      const updateRoleDto: UpdateRoleDto = {
        description: 'Updated'
      };
      const error = new Error('Role not found');

      mockRoleRepository.updateById.mockRejectedValue(error);

      await expect(service.updateById(roleId, updateRoleDto)).rejects.toThrow('Role not found');
    });

    it('should handle repository errors when updating', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        roleName: 'Updated'
      };
      const error = new Error('Database connection failed');

      mockRoleRepository.updateById.mockRejectedValue(error);

      await expect(service.updateById(roleId, updateRoleDto)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete role successfully', async () => {
      const roleId = 'role-123';
      const deletedRole = { ...mockRole, deletedAt: new Date() };

      mockRoleRepository.softDelete = jest.fn().mockResolvedValue(deletedRole);

      const result = await service.softDelete(roleId);

      expect(result).toEqual(deletedRole);
      expect(mockRoleRepository.softDelete).toHaveBeenCalledWith(roleId);
      expect(mockRoleRepository.softDelete).toHaveBeenCalledTimes(1);
    });

    it('should set deletedAt when soft deleting', async () => {
      const roleId = 'role-123';
      const deletedRole = { ...mockRole, deletedAt: new Date() };

      mockRoleRepository.softDelete = jest.fn().mockResolvedValue(deletedRole);

      const result = await service.softDelete(roleId);

      expect(result.deletedAt).toBeDefined();
      expect(result.deletedAt).toBeInstanceOf(Date);
    });

    it('should propagate errors when soft delete fails', async () => {
      const roleId = 'role-123';
      const error = new Error('Database error');

      mockRoleRepository.softDelete = jest.fn().mockRejectedValue(error);

      await expect(service.softDelete(roleId)).rejects.toThrow('Database error');
      expect(mockRoleRepository.softDelete).toHaveBeenCalledWith(roleId);
    });
  });

  // ============================================
  // GET ROLE ID BY NAME OR THROW
  // ============================================
  describe('getRoleIdByNameOrThrow', () => {
    it('should return roleId when role found', async () => {
      const roleName = 'STUDENT';
      const roleId = 'role-123';

      mockRoleRepository.findRoleIdByName.mockResolvedValue(roleId);

      const result = await service.getRoleIdByNameOrThrow(roleName);

      expect(result).toBe(roleId);
      expect(mockRoleRepository.findRoleIdByName).toHaveBeenCalledWith(roleName);
      expect(mockRoleRepository.findRoleIdByName).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when role not found', async () => {
      const roleName = 'NON_EXISTENT';

      mockRoleRepository.findRoleIdByName.mockResolvedValue(null);

      await expect(service.getRoleIdByNameOrThrow(roleName)).rejects.toThrow(NotFoundException);
      await expect(service.getRoleIdByNameOrThrow(roleName)).rejects.toThrow(`Quyền ${roleName} không tồn tại`);
      expect(mockRoleRepository.findRoleIdByName).toHaveBeenCalledWith(roleName);
    });

    it('should handle different role names', async () => {
      const roleName = 'ADMIN';
      const roleId = 'role-456';

      mockRoleRepository.findRoleIdByName.mockResolvedValue(roleId);

      const result = await service.getRoleIdByNameOrThrow(roleName);

      expect(result).toBe('role-456');
    });

    it('should propagate repository errors', async () => {
      const roleName = 'STUDENT';
      const error = new Error('Database connection failed');

      mockRoleRepository.findRoleIdByName.mockRejectedValue(error);

      await expect(service.getRoleIdByNameOrThrow(roleName)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // FIND ROLE ID BY NAME
  // ============================================
  describe('findRoleIdByName', () => {
    it('should return roleId when role found', async () => {
      const roleName = 'STUDENT';
      const roleId = 'role-123';

      mockRoleRepository.findRoleIdByName.mockResolvedValue(roleId);

      const result = await service.findRoleIdByName(roleName);

      expect(result).toBe(roleId);
      expect(mockRoleRepository.findRoleIdByName).toHaveBeenCalledWith(roleName);
      expect(mockRoleRepository.findRoleIdByName).toHaveBeenCalledTimes(1);
    });

    it('should return null when role not found', async () => {
      const roleName = 'NON_EXISTENT';

      mockRoleRepository.findRoleIdByName.mockResolvedValue(null);

      const result = await service.findRoleIdByName(roleName);

      expect(result).toBeNull();
      expect(mockRoleRepository.findRoleIdByName).toHaveBeenCalledWith(roleName);
    });

    it('should handle different role names', async () => {
      const roleName = 'ADMIN';
      const roleId = 'role-456';

      mockRoleRepository.findRoleIdByName.mockResolvedValue(roleId);

      const result = await service.findRoleIdByName(roleName);

      expect(result).toBe('role-456');
    });

    it('should propagate repository errors', async () => {
      const roleName = 'STUDENT';
      const error = new Error('Database connection failed');

      mockRoleRepository.findRoleIdByName.mockRejectedValue(error);

      await expect(service.findRoleIdByName(roleName)).rejects.toThrow('Database connection failed');
    });
  });
});

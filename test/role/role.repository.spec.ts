import { Test, TestingModule } from '@nestjs/testing';
import { Role } from 'generated/prisma/client';
import { RoleRepository } from 'modules/role/repositories/role.repository';
import { PrismaService } from 'modules/prisma/prisma.service';
import { CreateRoleDto, UpdateRoleDto } from 'modules/role/dtos';

describe('RoleRepository', () => {
  let repository: RoleRepository;
  let prisma: PrismaService;

  const mockPrismaService = {
    role: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn()
    }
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
        RoleRepository,
        {
          provide: PrismaService,
          useValue: mockPrismaService
        }
      ]
    }).compile();

    repository = module.get<RoleRepository>(RoleRepository);
    prisma = module.get<PrismaService>(PrismaService);

    jest.clearAllMocks();
  });

  // ============================================
  // SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(repository).toBeDefined();
      expect(prisma).toBeDefined();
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

      mockPrismaService.role.create.mockResolvedValue({
        ...mockRole,
        roleId: 'role-456',
        roleName: 'ADMIN',
        description: 'Vai trò quản trị viên'
      });

      const result = await repository.create(createRoleDto);

      expect(result).toBeDefined();
      expect(result.roleName).toBe('ADMIN');
      expect(mockPrismaService.role.create).toHaveBeenCalledWith({ data: createRoleDto });
      expect(mockPrismaService.role.create).toHaveBeenCalledTimes(1);
    });

    it('should create role with all properties', async () => {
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

      mockPrismaService.role.create.mockResolvedValue(createdRole);

      const result = await repository.create(createRoleDto);

      expect(result.roleId).toBeDefined();
      expect(result.roleName).toBe('TEACHER');
      expect(result.description).toBe('Vai trò giáo viên');
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });

    it('should handle errors when creating role', async () => {
      const createRoleDto: CreateRoleDto = {
        roleName: 'ADMIN'
      };
      const error = new Error('Database error');

      mockPrismaService.role.create.mockRejectedValue(error);

      await expect(repository.create(createRoleDto)).rejects.toThrow('Database error');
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

      mockPrismaService.role.update.mockResolvedValue(updatedRole);

      const result = await repository.updateById(roleId, updateRoleDto);

      expect(result).toEqual(updatedRole);
      expect(mockPrismaService.role.update).toHaveBeenCalledWith({
        where: { roleId },
        data: updateRoleDto
      });
      expect(mockPrismaService.role.update).toHaveBeenCalledTimes(1);
    });

    it('should update only specified fields', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        roleName: 'ADMIN'
      };
      const updatedRole = { ...mockRole, roleName: 'ADMIN' };

      mockPrismaService.role.update.mockResolvedValue(updatedRole);

      const result = await repository.updateById(roleId, updateRoleDto);

      expect(result).not.toBeNull();
      expect(result?.roleName).toBe('ADMIN');
      expect(mockPrismaService.role.update).toHaveBeenCalledWith({
        where: { roleId },
        data: updateRoleDto
      });
    });

    it('should return null when role not found', async () => {
      const roleId = 'non-existent-id';
      const updateRoleDto: UpdateRoleDto = {
        description: 'Updated'
      };

      mockPrismaService.role.update.mockResolvedValue(null);

      const result = await repository.updateById(roleId, updateRoleDto);

      expect(result).toBeNull();
    });

    it('should handle database errors during update', async () => {
      const roleId = 'role-123';
      const updateRoleDto: UpdateRoleDto = {
        roleName: 'Updated'
      };
      const error = new Error('Database connection failed');

      mockPrismaService.role.update.mockRejectedValue(error);

      await expect(repository.updateById(roleId, updateRoleDto)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete role successfully', async () => {
      const roleId = 'role-123';
      const deletedRole = { ...mockRole, deletedAt: new Date() };

      mockPrismaService.role.update.mockResolvedValue(deletedRole);

      const result = await repository.softDelete(roleId);

      expect(result).toEqual(deletedRole);
      expect(mockPrismaService.role.update).toHaveBeenCalledWith({
        where: { roleId },
        data: { deletedAt: expect.any(Date) }
      });
      expect(mockPrismaService.role.update).toHaveBeenCalledTimes(1);
    });

    it('should set deletedAt to current time', async () => {
      const roleId = 'role-123';
      const before = new Date();
      const deletedRole = { ...mockRole, deletedAt: new Date() };

      mockPrismaService.role.update.mockResolvedValue(deletedRole);

      const result = await repository.softDelete(roleId);
      const after = new Date();

      expect(result.deletedAt).toBeDefined();
      expect(result.deletedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(result.deletedAt!.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it('should propagate errors when soft deleting', async () => {
      const roleId = 'role-123';
      const error = new Error('Database error');

      mockPrismaService.role.update.mockRejectedValue(error);

      await expect(repository.softDelete(roleId)).rejects.toThrow('Database error');
      expect(mockPrismaService.role.update).toHaveBeenCalledWith({
        where: { roleId },
        data: { deletedAt: expect.any(Date) }
      });
    });
  });

  // ============================================
  // FIND ROLE ID BY NAME
  // ============================================
  describe('findRoleIdByName', () => {
    it('should find role id by name successfully', async () => {
      const roleName = 'STUDENT';

      mockPrismaService.role.findUnique.mockResolvedValue(mockRole);

      const result = await repository.findRoleIdByName(roleName);

      expect(result).toBe('role-123');
      expect(mockPrismaService.role.findUnique).toHaveBeenCalledWith({
        where: { roleName }
      });
      expect(mockPrismaService.role.findUnique).toHaveBeenCalledTimes(1);
    });

    it('should return null when role not found', async () => {
      const roleName = 'NON_EXISTENT';

      mockPrismaService.role.findUnique.mockResolvedValue(null);

      const result = await repository.findRoleIdByName(roleName);

      expect(result).toBeNull();
      expect(mockPrismaService.role.findUnique).toHaveBeenCalledWith({
        where: { roleName }
      });
    });

    it('should handle different role names', async () => {
      const roleName = 'ADMIN';
      const adminRole = { ...mockRole, roleId: 'role-456', roleName: 'ADMIN' };

      mockPrismaService.role.findUnique.mockResolvedValue(adminRole);

      const result = await repository.findRoleIdByName(roleName);

      expect(result).toBe('role-456');
    });

    it('should handle database errors', async () => {
      const roleName = 'STUDENT';
      const error = new Error('Database connection failed');

      mockPrismaService.role.findUnique.mockRejectedValue(error);

      await expect(repository.findRoleIdByName(roleName)).rejects.toThrow('Database connection failed');
    });
  });
});

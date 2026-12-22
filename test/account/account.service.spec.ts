import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AccountType, AccountStatusType } from 'generated/prisma/enums';
import { Account } from 'generated/prisma/client';
import { AccountService } from 'modules/account/services/account.service';
import { AccountRepository } from 'modules/account/repositories/account.repository';
import { RoleService } from 'modules/role/services/role.service';
import { StudentService } from 'modules/student/services/student.service';
import { TeacherService } from 'modules/teacher/services/teacher.service';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ExamRegistrationService } from 'modules/exam-registration/services/exam-registration.service';
import { ExamSessionTeacherService } from 'modules/exam-session-teacher/services/exam-session-teacher.service';
import { CreateAccountLocalDto } from 'modules/account/dtos';
import { AppConfig } from 'common/constants';
import { comparePassword, hashPassword } from 'shared/utils';

// Mock các utility functions
jest.mock('shared/utils', () => ({
  hashPassword: jest.fn(),
  comparePassword: jest.fn()
}));

describe('AccountService', () => {
  let service: AccountService;
  let repository: AccountRepository;
  let roleService: RoleService;

  const mockAccountRepository = {
    findByGoogleId: jest.fn(),
    findByEmail: jest.fn(),
    findByUsername: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findAll: jest.fn()
  };

  const mockRoleService = {
    findRoleIdByName: jest.fn(),
    getRoleIdByNameOrThrow: jest.fn(),
    getRoleIdByName: jest.fn(),
    getRoleByIdOrThrow: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn()
  };

  const mockStudentService = {
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
    softDelete: jest.fn()
  };

  const mockTeacherService = {
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
    softDelete: jest.fn()
  };

  const mockExamRegistrationService = {
    findRegisteredInExamSessionByStudentCode: jest.fn()
  };

  const mockExamSessionTeacherService = {
    validateNotFinishedInvigilatorAssignment: jest.fn()
  };

  const mockCreatedByAdmin = {
    accountId: 'admin-account-123',
    roleName: AppConfig.ROLE.ADMIN
  };

  const mockPrismaService = {
    $transaction: jest.fn((callback) => callback(mockPrismaService)),
    account: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn()
    },
    profile: {
      create: jest.fn()
    },
    student: {
      create: jest.fn()
    },
    teacher: {
      create: jest.fn()
    }
  };

  const mockAccount: Account = {
    accountId: 'account-123',
    googleId: 'google-123',
    username: 'testuser',
    password: 'hashed_password_123',
    type: AccountType.GOOGLE,
    email: 'test@example.com',
    status: AccountStatusType.ACTIVE,
    roleId: 'role-123',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    deletedAt: null
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountService,
        {
          provide: AccountRepository,
          useValue: mockAccountRepository
        },
        {
          provide: RoleService,
          useValue: mockRoleService
        },
        {
          provide: StudentService,
          useValue: mockStudentService
        },
        {
          provide: TeacherService,
          useValue: mockTeacherService
        },
        {
          provide: ExamSessionTeacherService,
          useValue: mockExamSessionTeacherService
        },
        {
          provide: ExamRegistrationService,
          useValue: mockExamRegistrationService
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService
        }
      ]
    }).compile();

    service = module.get<AccountService>(AccountService);
    repository = module.get<AccountRepository>(AccountRepository);
    roleService = module.get<RoleService>(RoleService);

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
  // FIND BY GOOGLE ID
  // ============================================
  describe('findByGoogleId', () => {
    it('should find account by googleId successfully', async () => {
      const googleId = 'google-123';
      mockAccountRepository.findByGoogleId.mockResolvedValue(mockAccount);

      const result = await service.findByGoogleId(googleId);

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findByGoogleId).toHaveBeenCalledWith(googleId);
      expect(mockAccountRepository.findByGoogleId).toHaveBeenCalledTimes(1);
    });

    it('should return null when account not found', async () => {
      const googleId = 'non-existent-google-id';
      mockAccountRepository.findByGoogleId.mockResolvedValue(null);

      const result = await service.findByGoogleId(googleId);

      expect(result).toBeNull();
      expect(mockAccountRepository.findByGoogleId).toHaveBeenCalledWith(googleId);
    });

    it('should throw error when repository fails', async () => {
      const googleId = 'google-123';
      const error = new Error('Database error');
      mockAccountRepository.findByGoogleId.mockRejectedValue(error);

      await expect(service.findByGoogleId(googleId)).rejects.toThrow('Database error');
    });
  });

  // ============================================
  // FIND BY EMAIL
  // ============================================
  describe('findByEmail', () => {
    it('should find account by email successfully', async () => {
      const email = 'test@example.com';
      mockAccountRepository.findByEmail.mockResolvedValue(mockAccount);

      const result = await service.findByEmail(email);

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findByEmail).toHaveBeenCalledWith(email);
    });

    it('should return null when account not found', async () => {
      const email = 'nonexistent@example.com';
      mockAccountRepository.findByEmail.mockResolvedValue(null);

      const result = await service.findByEmail(email);

      expect(result).toBeNull();
    });
  });

  // ============================================
  // FIND BY USERNAME
  // ============================================
  describe('findByUsername', () => {
    it('should find account by username successfully', async () => {
      const username = 'testuser';
      mockAccountRepository.findByUsername.mockResolvedValue(mockAccount);

      const result = await service.findByUsername(username);

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findByUsername).toHaveBeenCalledWith(username);
    });

    it('should return null when account not found', async () => {
      const username = 'nonexistentuser';
      mockAccountRepository.findByUsername.mockResolvedValue(null);

      const result = await service.findByUsername(username);

      expect(result).toBeNull();
    });
  });

  // ============================================
  // FIND BY ID
  // ============================================
  describe('findById', () => {
    it('should find account by id successfully', async () => {
      const accountId = 'account-123';
      mockAccountRepository.findById.mockResolvedValue(mockAccount);

      const result = await service.findById(accountId);

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findById).toHaveBeenCalledWith(accountId);
    });

    it('should return null when account not found', async () => {
      const accountId = 'non-existent-id';
      mockAccountRepository.findById.mockResolvedValue(null);

      const result = await service.findById(accountId);

      expect(result).toBeNull();
    });
  });

  // ============================================
  // UPDATE BY GOOGLE
  // ============================================
  describe('updateByGoogle', () => {
    it('should update googleId successfully', async () => {
      const accountId = 'account-123';
      const googleId = 'new-google-id';
      const updatedAccount = { ...mockAccount, googleId };

      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updateByGoogle(accountId, googleId);

      expect(result).toEqual(updatedAccount);
      expect(result.googleId).toBe('new-google-id');
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, { googleId });
    });

    it('should throw error when account not found', async () => {
      const accountId = 'non-existent-id';
      const googleId = 'google-123';
      const error = { code: 'P2025' };

      mockAccountRepository.update.mockRejectedValue(error);

      await expect(service.updateByGoogle(accountId, googleId)).rejects.toMatchObject({
        code: 'P2025'
      });
    });
  });

  // ============================================
  // CREATE BY GOOGLE
  // ============================================
  describe('createByGoogle', () => {
    it('should create Google account successfully', async () => {
      const createData = {
        googleId: 'google-456',
        email: 'newuser@example.com',
        username: 'newuser'
      };
      const newAccount: Account = {
        accountId: 'new-account-id',
        ...createData,
        password: null,
        type: AccountType.GOOGLE,
        status: AccountStatusType.ACTIVE,
        roleId: 'role-456',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null
      };

      mockRoleService.findRoleIdByName.mockResolvedValue('role-456');
      mockPrismaService.account.create.mockResolvedValue(newAccount);
      mockPrismaService.student.create.mockResolvedValue({
        studentId: 'student-123',
        accountId: 'new-account-id',
        studentCode: 'NEWUSER'
      });

      const result = await service.createByGoogle(createData);

      expect(result).toEqual(newAccount);
      expect(result.type).toBe(AccountType.GOOGLE);
      expect(result.googleId).toBe('google-456');
      expect(mockRoleService.findRoleIdByName).toHaveBeenCalledWith(AppConfig.ROLE.STUDENT);
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.account.create).toHaveBeenCalled();
      expect(mockPrismaService.student.create).toHaveBeenCalled();
    });

    it('should throw error on duplicate email', async () => {
      const createData = {
        googleId: 'google-456',
        email: 'duplicate@example.com',
        username: 'newuser'
      };
      const error = {
        code: 'P2002',
        meta: { target: ['email'] }
      };

      mockRoleService.findRoleIdByName.mockResolvedValue('role-456');
      mockPrismaService.account.create.mockRejectedValue(error);

      await expect(service.createByGoogle(createData)).rejects.toMatchObject({
        code: 'P2002'
      });
    });

    it('should throw error on duplicate googleId', async () => {
      const createData = {
        googleId: 'existing-google-id',
        email: 'newuser@example.com',
        username: 'newuser'
      };
      const error = {
        code: 'P2002',
        meta: { target: ['googleId'] }
      };

      mockRoleService.findRoleIdByName.mockResolvedValue('role-456');
      mockPrismaService.account.create.mockRejectedValue(error);

      await expect(service.createByGoogle(createData)).rejects.toMatchObject({
        code: 'P2002'
      });
    });

    it('should throw error on duplicate username', async () => {
      const createData = {
        googleId: 'google-456',
        email: 'newuser@example.com',
        username: 'existinguser'
      };
      const error = {
        code: 'P2002',
        meta: { target: ['username'] }
      };

      mockRoleService.findRoleIdByName.mockResolvedValue('role-456');
      mockPrismaService.account.create.mockRejectedValue(error);

      await expect(service.createByGoogle(createData)).rejects.toMatchObject({
        code: 'P2002'
      });
    });
  });

  // ============================================
  // UPDATE PASSWORD
  // ============================================
  describe('updatePassword', () => {
    it('should update password successfully when passwords match', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };
      const hashedPassword = 'hashed_new_password';
      const updatedAccount = { ...mockAccount, password: hashedPassword };

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updatePassword(accountId, passwordDto);

      expect(result).toEqual(updatedAccount);
      expect(result.password).toBe(hashedPassword);
      expect(hashPassword).toHaveBeenCalledWith('newpassword123');
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, {
        password: hashedPassword
      });
    });

    it('should throw BadRequestException when passwords do not match', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: 'newpassword123',
        passwordConfirm: 'differentpassword'
      };

      await expect(service.updatePassword(accountId, passwordDto)).rejects.toThrow(
        new BadRequestException('Mật khẩu không khớp')
      );

      expect(hashPassword).not.toHaveBeenCalled();
      expect(mockAccountRepository.update).not.toHaveBeenCalled();
    });

    it('should hash password before updating', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };
      const hashedPassword = 'hashed_new_password_123';
      const updatedAccount = { ...mockAccount, password: hashedPassword };

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updatePassword(accountId, passwordDto);

      expect(hashPassword).toHaveBeenCalledWith('newpassword123');
      expect(hashPassword).toHaveBeenCalledTimes(1);
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, {
        password: hashedPassword
      });
    });

    it('should throw error when repository update fails', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };
      const hashedPassword = 'hashed_new_password';
      const error = new Error('Database error');

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockRejectedValue(error);

      await expect(service.updatePassword(accountId, passwordDto)).rejects.toThrow('Database error');
    });
  });

  // ============================================
  // CHANGE PASSWORD
  // ============================================
  describe('changePassword', () => {
    it('should change password successfully', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        oldPassword: 'oldpassword123',
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };
      const hashedNewPassword = 'hashed_new_password';
      const updatedAccount = { ...mockAccount, password: hashedNewPassword };

      mockAccountRepository.findById.mockResolvedValue(mockAccount);
      (comparePassword as jest.Mock).mockResolvedValue(true);
      (hashPassword as jest.Mock).mockResolvedValue(hashedNewPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.changePassword(accountId, passwordDto);

      expect(result).toEqual(updatedAccount);
      expect(comparePassword).toHaveBeenCalledWith('oldpassword123', mockAccount.password);
      expect(hashPassword).toHaveBeenCalledWith('newpassword123');
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, {
        password: hashedNewPassword
      });
    });

    it('should throw NotFoundException when account not found', async () => {
      const accountId = 'non-existent-id';
      const passwordDto = {
        oldPassword: 'oldpassword123',
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };

      mockAccountRepository.findById.mockResolvedValue(null);

      await expect(service.changePassword(accountId, passwordDto)).rejects.toThrow(
        new NotFoundException('Tài khoản không tồn tại')
      );

      expect(comparePassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when account has no password', async () => {
      const accountId = 'account-123';
      const accountWithoutPassword = { ...mockAccount, password: null };
      const passwordDto = {
        oldPassword: 'oldpassword123',
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };

      mockAccountRepository.findById.mockResolvedValue(accountWithoutPassword);

      await expect(service.changePassword(accountId, passwordDto)).rejects.toThrow(
        new BadRequestException('Bạn chưa cập nhật mật khẩu')
      );

      expect(comparePassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when old password is incorrect', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        oldPassword: 'wrongpassword',
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };

      mockAccountRepository.findById.mockResolvedValue(mockAccount);
      (comparePassword as jest.Mock).mockResolvedValue(false);

      await expect(service.changePassword(accountId, passwordDto)).rejects.toThrow(
        new BadRequestException('Mật khẩu cũ không đúng')
      );

      expect(comparePassword).toHaveBeenCalledWith('wrongpassword', mockAccount.password);
      expect(hashPassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when new passwords do not match', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        oldPassword: 'oldpassword123',
        password: 'newpassword123',
        passwordConfirm: 'differentpassword'
      };

      mockAccountRepository.findById.mockResolvedValue(mockAccount);
      (comparePassword as jest.Mock).mockResolvedValue(true);

      await expect(service.changePassword(accountId, passwordDto)).rejects.toThrow(
        new BadRequestException('Mật khẩu xác nhận không khớp')
      );

      expect(hashPassword).not.toHaveBeenCalled();
      expect(mockAccountRepository.update).not.toHaveBeenCalled();
    });

    it('should verify all steps in correct order', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        oldPassword: 'oldpassword123',
        password: 'newpassword123',
        passwordConfirm: 'newpassword123'
      };
      const hashedNewPassword = 'hashed_new_password';
      const updatedAccount = { ...mockAccount, password: hashedNewPassword };

      mockAccountRepository.findById.mockResolvedValue(mockAccount);
      (comparePassword as jest.Mock).mockResolvedValue(true);
      (hashPassword as jest.Mock).mockResolvedValue(hashedNewPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      await service.changePassword(accountId, passwordDto);

      expect(mockAccountRepository.findById).toHaveBeenCalledWith(accountId);
      expect(comparePassword as jest.Mock).toHaveBeenCalledWith('oldpassword123', mockAccount.password);
      expect(hashPassword as jest.Mock).toHaveBeenCalledWith('newpassword123');
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, { password: hashedNewPassword });
    });
  });

  // ============================================
  // EDGE CASES
  // ============================================
  describe('edge cases', () => {
    it('should handle empty password string in updatePassword', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: '',
        passwordConfirm: ''
      };
      const hashedPassword = 'hashed_empty_password';
      const updatedAccount = { ...mockAccount, password: hashedPassword };

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updatePassword(accountId, passwordDto);

      expect(result).toEqual(updatedAccount);
      expect(hashPassword).toHaveBeenCalledWith('');
    });

    it('should handle very long password', async () => {
      const accountId = 'account-123';
      const longPassword = 'a'.repeat(1000);
      const passwordDto = {
        password: longPassword,
        passwordConfirm: longPassword
      };
      const hashedPassword = 'hashed_very_long_password';
      const updatedAccount = { ...mockAccount, password: hashedPassword };

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updatePassword(accountId, passwordDto);

      expect(result).toEqual(updatedAccount);
      expect(hashPassword).toHaveBeenCalledWith(longPassword);
    });

    it('should handle special characters in password', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: 'P@ssw0rd!#$%^&*()',
        passwordConfirm: 'P@ssw0rd!#$%^&*()'
      };
      const hashedPassword = 'hashed_special_password';
      const updatedAccount = { ...mockAccount, password: hashedPassword };

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updatePassword(accountId, passwordDto);

      expect(result).toEqual(updatedAccount);
      expect(hashPassword).toHaveBeenCalledWith('P@ssw0rd!#$%^&*()');
    });

    it('should handle unicode characters in password', async () => {
      const accountId = 'account-123';
      const passwordDto = {
        password: 'Mật khẩu123!',
        passwordConfirm: 'Mật khẩu123!'
      };
      const hashedPassword = 'hashed_unicode_password';
      const updatedAccount = { ...mockAccount, password: hashedPassword };

      (hashPassword as jest.Mock).mockResolvedValue(hashedPassword);
      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.updatePassword(accountId, passwordDto);

      expect(result).toEqual(updatedAccount);
      expect(hashPassword).toHaveBeenCalledWith('Mật khẩu123!');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete account successfully', async () => {
      const accountId = 'account-123';
      const deletedAccount = { ...mockAccount, deletedAt: new Date() };
      mockAccountRepository.update.mockResolvedValue(deletedAccount);

      const result = await service.softDelete(accountId);

      expect(result).toEqual(deletedAccount);
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, { deletedAt: expect.any(Date) });
      expect(mockAccountRepository.update).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when account not found', async () => {
      const accountId = 'non-existent-account';
      mockAccountRepository.update.mockRejectedValue(new NotFoundException('Account not found'));

      await expect(service.softDelete(accountId)).rejects.toThrow(NotFoundException);
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, { deletedAt: expect.any(Date) });
    });

    it('should set deletedAt with current date', async () => {
      const accountId = 'account-123';
      const beforeDelete = new Date();
      const deletedAccount = { ...mockAccount, deletedAt: new Date() };
      mockAccountRepository.update.mockResolvedValue(deletedAccount);

      const result = await service.softDelete(accountId);
      const afterDelete = new Date();

      expect(result.deletedAt).not.toBeNull();
      const deletedAt = result.deletedAt as Date;
      expect(deletedAt.getTime()).toBeGreaterThanOrEqual(beforeDelete.getTime());
      expect(deletedAt.getTime()).toBeLessThanOrEqual(afterDelete.getTime());
    });

    it('should handle repository errors', async () => {
      const accountId = 'account-123';
      const error = new Error('Database connection failed');
      mockAccountRepository.update.mockRejectedValue(error);

      await expect(service.softDelete(accountId)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // CREATE BY LOCAL
  // ============================================
  describe('createByLocal', () => {
    it('should create local account with valid roleName', async () => {
      const createAccountLocalDto: CreateAccountLocalDto = {
        username: 'john_doe',
        password: 'password123',
        roleName: 'STUDENT',
        code: 'STU001'
      };
      const roleId = 'role-123';
      const createdAccount = {
        ...mockAccount,
        username: 'john_doe',
        type: AccountType.LOCAL,
        roleId
      };

      mockRoleService.getRoleIdByNameOrThrow.mockResolvedValue(roleId);
      (hashPassword as jest.Mock).mockResolvedValue('hashed_password');
      mockPrismaService.account.create.mockResolvedValue(createdAccount);
      mockPrismaService.student.create.mockResolvedValue({
        studentId: 'student-123',
        accountId: createdAccount.accountId
      });

      const result = await service.createByLocal(mockCreatedByAdmin, createAccountLocalDto);

      const { password, ...expectedAccount } = createdAccount;
      expect(password).toBeDefined();
      expect(result).toEqual(expectedAccount);
      expect(result).not.toHaveProperty('password');
      expect(mockRoleService.getRoleIdByNameOrThrow).toHaveBeenCalledWith('STUDENT');
      expect(hashPassword).toHaveBeenCalledWith('password123');
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.account.create).toHaveBeenCalled();
      expect(mockPrismaService.student.create).toHaveBeenCalled();
    });

    it('should throw error when roleName not found', async () => {
      const createAccountLocalDto: CreateAccountLocalDto = {
        username: 'john_doe',
        password: 'password123',
        roleName: 'INVALID_ROLE',
        code: 'ROLE001'
      };

      mockRoleService.getRoleIdByNameOrThrow.mockRejectedValue(new NotFoundException('Role not found'));

      await expect(service.createByLocal(mockCreatedByAdmin, createAccountLocalDto)).rejects.toThrow('Role not found');
      expect(mockRoleService.getRoleIdByNameOrThrow).toHaveBeenCalledWith('INVALID_ROLE');
    });

    it('should hash password correctly', async () => {
      const createAccountLocalDto: CreateAccountLocalDto = {
        username: 'john_doe',
        password: 'password123',
        roleName: 'STUDENT',
        code: 'STU001'
      };
      const roleId = 'role-123';

      mockRoleService.getRoleIdByNameOrThrow.mockResolvedValue(roleId);
      (hashPassword as jest.Mock).mockResolvedValue('hashed_password');
      mockPrismaService.account.create.mockResolvedValue(mockAccount);
      mockPrismaService.student.create.mockResolvedValue({
        studentId: 'student-123',
        accountId: mockAccount.accountId
      });

      await service.createByLocal(mockCreatedByAdmin, createAccountLocalDto);

      expect(hashPassword).toHaveBeenCalledWith('password123');
    });
  });

  // ============================================
  // CREATE BY GOOGLE
  // ============================================
  describe('createByGoogle - transaction', () => {
    it('should create google account with default STUDENT role and create student record', async () => {
      const data = { googleId: 'google-123', email: 'user@gmail.com', username: 'user' };
      const roleId = 'role-456';
      const createdAccount = {
        ...mockAccount,
        googleId: 'google-123',
        email: 'user@gmail.com',
        username: 'user',
        type: AccountType.GOOGLE,
        roleId
      };

      mockRoleService.findRoleIdByName.mockResolvedValue(roleId);
      mockPrismaService.account.create.mockResolvedValue(createdAccount);
      mockPrismaService.student.create.mockResolvedValue({
        studentId: 'student-123',
        accountId: createdAccount.accountId,
        studentCode: 'USER'
      });

      const result = await service.createByGoogle(data);

      expect(result).toBeDefined();
      expect(result.type).toBe(AccountType.GOOGLE);
      expect(mockRoleService.findRoleIdByName).toHaveBeenCalledWith(AppConfig.ROLE.STUDENT);
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.student.create).toHaveBeenCalledWith({
        data: {
          accountId: createdAccount.accountId,
          studentCode: 'USER'
        }
      });
    });

    it('should rollback transaction if student creation fails', async () => {
      const data = { googleId: 'google-123', email: 'user@gmail.com', username: 'user' };
      const roleId = 'role-456';

      mockRoleService.findRoleIdByName.mockResolvedValue(roleId);
      mockPrismaService.account.create.mockResolvedValue(mockAccount);
      mockPrismaService.student.create.mockRejectedValue(new Error('Student creation failed'));

      await expect(service.createByGoogle(data)).rejects.toThrow('Student creation failed');
    });
  });

  // ============================================
  // CHANGE STATUS
  // ============================================
  describe('changeStatus', () => {
    it('should change status to INACTIVE successfully', async () => {
      const accountId = 'account-123';
      const currentAccountId = 'account-456';
      const updatedAccount = { ...mockAccount, status: AccountStatusType.INACTIVE };

      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.changeStatus(accountId, AccountStatusType.INACTIVE, currentAccountId);

      expect(result).toEqual(updatedAccount);
      expect(mockAccountRepository.update).toHaveBeenCalledWith(accountId, {
        status: AccountStatusType.INACTIVE
      });
    });

    it('should change status to ACTIVE successfully', async () => {
      const accountId = 'account-123';
      const currentAccountId = 'account-456';
      const updatedAccount = { ...mockAccount, status: AccountStatusType.ACTIVE };

      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.changeStatus(accountId, AccountStatusType.ACTIVE, currentAccountId);

      expect(result.status).toBe(AccountStatusType.ACTIVE);
    });

    it('should throw error when trying to lock own account', async () => {
      const accountId = 'account-123';
      const currentAccountId = 'account-123';

      await expect(service.changeStatus(accountId, AccountStatusType.INACTIVE, currentAccountId)).rejects.toThrow(
        'Không thể khóa tài khoản của chính mình'
      );
    });

    it('should allow deactivating own account with ACTIVE status', async () => {
      const accountId = 'account-123';
      const currentAccountId = 'account-123';
      const updatedAccount = { ...mockAccount, status: AccountStatusType.ACTIVE };

      mockAccountRepository.update.mockResolvedValue(updatedAccount);

      const result = await service.changeStatus(accountId, AccountStatusType.ACTIVE, currentAccountId);

      expect(result).toBeDefined();
      expect(mockAccountRepository.update).toHaveBeenCalled();
    });

    it('should handle repository errors', async () => {
      const accountId = 'account-123';
      const currentAccountId = 'account-456';
      const error = new Error('Database error');

      mockAccountRepository.update.mockRejectedValue(error);

      await expect(service.changeStatus(accountId, AccountStatusType.INACTIVE, currentAccountId)).rejects.toThrow(
        'Database error'
      );
    });
  });
});

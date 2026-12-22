// account.repository.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { Account, AccountType } from 'generated/prisma/client';
import { AccountStatusType } from 'generated/prisma/enums';
import { AccountRepository } from 'modules/account/repositories/account.repository';
import { PrismaService } from 'modules/prisma/prisma.service';

describe('AccountRepository', () => {
  let repository: AccountRepository;
  let prismaService: PrismaService;

  // Mock PrismaService
  const mockPrismaService = {
    account: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn()
    }
  };

  // Mock data
  const mockAccount: Account = {
    accountId: 'account-123',
    googleId: 'google-123',
    username: 'testuser',
    password: 'hashed_password',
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
        AccountRepository,
        {
          provide: PrismaService,
          useValue: mockPrismaService
        }
      ]
    }).compile();

    repository = module.get<AccountRepository>(AccountRepository);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // BASIC SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(repository).toBeDefined();
      expect(prismaService).toBeDefined();
    });
  });

  // ============================================
  // FIND BY GOOGLE ID
  // ============================================
  describe('findByGoogleId', () => {
    it('should find account by googleId successfully', async () => {
      // Arrange
      const googleId = 'google-123';
      mockPrismaService.account.findUnique.mockResolvedValue(mockAccount);

      // Act
      const result = await repository.findByGoogleId(googleId);

      // Assert
      expect(result).toEqual(mockAccount);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { googleId }
      });
    });

    it('should return null when account with googleId not found', async () => {
      // Arrange
      const googleId = 'non-existent-google-id';
      mockPrismaService.account.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findByGoogleId(googleId);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { googleId }
      });
    });

    it('should throw error when database fails', async () => {
      // Arrange
      const googleId = 'google-123';
      const error = new Error('Database connection failed');
      mockPrismaService.account.findUnique.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.findByGoogleId(googleId)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // FIND BY EMAIL
  // ============================================
  describe('findByEmail', () => {
    it('should find account by email successfully', async () => {
      // Arrange
      const email = 'test@example.com';
      mockPrismaService.account.findUnique.mockResolvedValue(mockAccount);

      // Act
      const result = await repository.findByEmail(email);

      // Assert
      expect(result).toEqual(mockAccount);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { email }
      });
    });

    it('should return null when account with email not found', async () => {
      // Arrange
      const email = 'nonexistent@example.com';
      mockPrismaService.account.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findByEmail(email);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { email }
      });
    });

    it('should handle email with special characters', async () => {
      // Arrange
      const email = 'test+alias@example.com';
      mockPrismaService.account.findUnique.mockResolvedValue(mockAccount);

      // Act
      const result = await repository.findByEmail(email);

      // Assert
      expect(result).toEqual(mockAccount);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { email }
      });
    });
  });

  // ============================================
  // FIND BY USERNAME
  // ============================================
  describe('findByUsername', () => {
    it('should find account by username successfully', async () => {
      // Arrange
      const username = 'testuser';
      mockPrismaService.account.findUnique.mockResolvedValue(mockAccount);

      // Act
      const result = await repository.findByUsername(username);

      // Assert
      expect(result).toEqual(mockAccount);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { username }
      });
    });

    it('should return null when account with username not found', async () => {
      // Arrange
      const username = 'nonexistentuser';
      mockPrismaService.account.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findByUsername(username);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { username }
      });
    });

    it('should be case-sensitive for username', async () => {
      // Arrange
      const username = 'TestUser'; // Different case
      mockPrismaService.account.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findByUsername(username);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { username: 'TestUser' }
      });
    });
  });

  // ============================================
  // FIND BY ID
  // ============================================
  describe('findById', () => {
    it('should find account by accountId successfully', async () => {
      // Arrange
      const accountId = 'account-123';
      mockPrismaService.account.findUnique.mockResolvedValue(mockAccount);

      // Act
      const result = await repository.findById(accountId);

      // Assert
      expect(result).toEqual(mockAccount);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { accountId }
      });
    });

    it('should return null when account with id not found', async () => {
      // Arrange
      const accountId = 'non-existent-id';
      mockPrismaService.account.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findById(accountId);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.account.findUnique).toHaveBeenCalledWith({
        where: { accountId }
      });
    });

    it('should handle UUID format accountId', async () => {
      // Arrange
      const accountId = '123e4567-e89b-12d3-a456-426614174000';
      const uuidAccount = { ...mockAccount, accountId };
      mockPrismaService.account.findUnique.mockResolvedValue(uuidAccount);

      // Act
      const result = await repository.findById(accountId);

      // Assert
      expect(result).toEqual(uuidAccount);
      expect(result?.accountId).toBe(accountId);
    });
  });

  // ============================================
  // UPDATE
  // ============================================
  describe('update', () => {
    it('should update account successfully with single field', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = { email: 'updated@example.com' };
      const updatedAccount = { ...mockAccount, ...updateData };

      mockPrismaService.account.update.mockResolvedValue(updatedAccount);

      // Act
      const result = await repository.update(accountId, updateData);

      // Assert
      expect(result).toEqual(updatedAccount);
      expect(mockPrismaService.account.update).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.account.update).toHaveBeenCalledWith({
        where: { accountId },
        data: updateData
      });
    });

    it('should update multiple fields successfully', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = {
        email: 'newemail@example.com',
        googleId: 'google-999',
        status: AccountStatusType.INACTIVE
      };
      const updatedAccount = { ...mockAccount, ...updateData };

      mockPrismaService.account.update.mockResolvedValue(updatedAccount);

      // Act
      const result = await repository.update(accountId, updateData);

      // Assert
      expect(result).toEqual(updatedAccount);
      expect(result.email).toBe('newemail@example.com');
      expect(result.googleId).toBe('google-999');
      expect(result.status).toBe(AccountStatusType.INACTIVE);
    });

    it('should update email successfully', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = { email: 'newemail@example.com' };
      const updatedAccount = { ...mockAccount, ...updateData };

      mockPrismaService.account.update.mockResolvedValue(updatedAccount);

      // Act
      const result = await repository.update(accountId, updateData);

      // Assert
      expect(result.email).toBe('newemail@example.com');
      expect(mockPrismaService.account.update).toHaveBeenCalledWith({
        where: { accountId },
        data: updateData
      });
    });

    it('should update password successfully', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = { password: 'new_hashed_password' };
      const updatedAccount = { ...mockAccount, ...updateData };

      mockPrismaService.account.update.mockResolvedValue(updatedAccount);

      // Act
      const result = await repository.update(accountId, updateData);

      // Assert
      expect(result.password).toBe('new_hashed_password');
    });

    it('should throw error when updating non-existent account', async () => {
      // Arrange
      const accountId = 'non-existent-id';
      const updateData = { email: 'newemail@example.com' };
      const error = { code: 'P2025', message: 'Record not found' };

      mockPrismaService.account.update.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.update(accountId, updateData)).rejects.toMatchObject({
        code: 'P2025'
      });
    });

    it('should throw error on unique constraint violation', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = { email: 'existing@example.com' };
      const error = {
        code: 'P2002',
        meta: { target: ['email'] },
        message: 'Unique constraint failed'
      };

      mockPrismaService.account.update.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.update(accountId, updateData)).rejects.toMatchObject({
        code: 'P2002'
      });
    });

    it('should handle partial update with undefined values', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = { email: undefined, googleId: 'new-google-id' };
      const updatedAccount = { ...mockAccount, googleId: 'new-google-id' };

      mockPrismaService.account.update.mockResolvedValue(updatedAccount);

      // Act
      const result = await repository.update(accountId, updateData);

      // Assert
      expect(result.googleId).toBe('new-google-id');
      expect(mockPrismaService.account.update).toHaveBeenCalledWith({
        where: { accountId },
        data: updateData
      });
    });
  });

  // ============================================
  // CREATE
  // ============================================
  describe('create', () => {
    it('should create account with Google type successfully', async () => {
      // Arrange
      const createData = {
        email: 'newuser@example.com',
        username: 'newuser',
        type: AccountType.GOOGLE,
        googleId: 'google-456',
        roleId: 'role-999'
      };
      const newAccount: Account = {
        ...mockAccount,
        accountId: 'new-account-id',
        ...createData,
        password: null,
        status: AccountStatusType.ACTIVE,
        deletedAt: null
      };

      mockPrismaService.account.create.mockResolvedValue(newAccount);

      // Act
      const result = await repository.create(createData);

      // Assert
      expect(result).toEqual(newAccount);
      expect(result.type).toBe(AccountType.GOOGLE);
      expect(result.googleId).toBe('google-456');
      expect(mockPrismaService.account.create).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.account.create).toHaveBeenCalledWith({
        data: createData
      });
    });

    it('should create account with LOCAL type and password', async () => {
      // Arrange
      const createData = {
        email: 'emailuser@example.com',
        username: 'emailuser',
        type: AccountType.LOCAL,
        password: 'hashed_password_123',
        roleId: 'role-456'
      };
      const newAccount: Account = {
        ...mockAccount,
        accountId: 'new-account-id',
        ...createData,
        googleId: null,
        status: AccountStatusType.ACTIVE,
        deletedAt: null
      };

      mockPrismaService.account.create.mockResolvedValue(newAccount);

      // Act
      const result = await repository.create(createData);

      // Assert
      expect(result).toEqual(newAccount);
      expect(result.type).toBe(AccountType.LOCAL);
      expect(result.password).toBe('hashed_password_123');
      expect(result.googleId).toBeNull();
    });

    it('should create account with minimal required fields', async () => {
      // Arrange
      const createData = {
        username: 'minimaluser',
        type: AccountType.LOCAL,
        roleId: 'role-001'
      };
      const newAccount: Account = {
        accountId: 'minimal-account-id',
        email: null,
        username: 'minimaluser',
        password: null,
        type: AccountType.LOCAL,
        googleId: null,
        status: AccountStatusType.ACTIVE,
        roleId: 'role-001',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null
      };

      mockPrismaService.account.create.mockResolvedValue(newAccount);

      // Act
      const result = await repository.create(createData);

      // Assert
      expect(result).toEqual(newAccount);
      expect(result.username).toBe('minimaluser');
    });

    it('should throw error on duplicate email', async () => {
      // Arrange
      const createData = {
        email: 'duplicate@example.com',
        username: 'newuser',
        type: AccountType.LOCAL,
        roleId: 'role-111'
      };
      const error = {
        code: 'P2002',
        meta: { target: ['email'] },
        message: 'Unique constraint failed on email'
      };

      mockPrismaService.account.create.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.create(createData)).rejects.toMatchObject({
        code: 'P2002',
        meta: { target: ['email'] }
      });
    });

    it('should throw error on duplicate username', async () => {
      // Arrange
      const createData = {
        email: 'newuser@example.com',
        username: 'existinguser',
        type: AccountType.LOCAL,
        roleId: 'role-111'
      };
      const error = {
        code: 'P2002',
        meta: { target: ['username'] },
        message: 'Unique constraint failed on username'
      };

      mockPrismaService.account.create.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.create(createData)).rejects.toMatchObject({
        code: 'P2002',
        meta: { target: ['username'] }
      });
    });

    it('should throw error on duplicate googleId', async () => {
      // Arrange
      const createData = {
        email: 'newgoogle@example.com',
        username: 'newgoogleuser',
        type: AccountType.GOOGLE,
        googleId: 'existing-google-id',
        roleId: 'role-222'
      };
      const error = {
        code: 'P2002',
        meta: { target: ['googleId'] },
        message: 'Unique constraint failed on googleId'
      };

      mockPrismaService.account.create.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.create(createData)).rejects.toMatchObject({
        code: 'P2002',
        meta: { target: ['googleId'] }
      });
    });

    it('should handle database connection failure', async () => {
      // Arrange
      const createData = {
        email: 'test@example.com',
        username: 'testuser',
        type: AccountType.LOCAL,
        roleId: 'role-333'
      };
      const error = new Error('Database connection timeout');

      mockPrismaService.account.create.mockRejectedValue(error);

      // Act & Assert
      await expect(repository.create(createData)).rejects.toThrow('Database connection timeout');
    });
  });

  // ============================================
  // EDGE CASES
  // ============================================
  describe('edge cases', () => {
    it('should handle empty string for optional fields', async () => {
      // Arrange
      const accountId = 'account-123';
      const updateData = { email: '' };
      const updatedAccount = { ...mockAccount, email: '' };

      mockPrismaService.account.update.mockResolvedValue(updatedAccount);

      // Act
      const result = await repository.update(accountId, updateData);

      // Assert
      expect(result.email).toBe('');
    });

    it('should handle very long email addresses', async () => {
      // Arrange
      const longEmail = 'very.long.email.address.with.many.dots@example.com';
      mockPrismaService.account.findUnique.mockResolvedValue({
        ...mockAccount,
        email: longEmail
      });

      // Act
      const result = await repository.findByEmail(longEmail);

      // Assert
      expect(result?.email).toBe(longEmail);
    });

    it('should handle special characters in username', async () => {
      // Arrange
      const username = 'user_name-123';
      mockPrismaService.account.findUnique.mockResolvedValue({
        ...mockAccount,
        username
      });

      // Act
      const result = await repository.findByUsername(username);

      // Assert
      expect(result?.username).toBe(username);
    });
  });
});

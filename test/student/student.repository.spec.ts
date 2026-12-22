// student.repository.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { Student } from 'generated/prisma/client';
import { StudentRepository } from 'modules/student/repositories/student.repository';
import { PrismaService } from 'modules/prisma/prisma.service';

describe('StudentRepository', () => {
  let repository: StudentRepository;
  let prismaService: PrismaService;

  // Mock PrismaService
  const mockPrismaService = {
    student: {
      findUnique: jest.fn(),
      update: jest.fn()
    }
  };

  // Mock data
  const mockStudent: Student = {
    studentId: 'student-123',
    accountId: 'account-123',
    studentCode: 'STU001',
    departmentId: null,
    enrollmentYear: null
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentRepository,
        {
          provide: PrismaService,
          useValue: mockPrismaService
        }
      ]
    }).compile();

    repository = module.get<StudentRepository>(StudentRepository);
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
  // FIND BY STUDENT ID
  // ============================================
  describe('findById', () => {
    it('should find student by studentId successfully', async () => {
      // Arrange
      const studentId = 'student-123';
      mockPrismaService.student.findUnique.mockResolvedValue(mockStudent);

      // Act
      const result = await repository.findById(studentId);

      // Assert
      expect(result).toEqual(mockStudent);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { studentId }
      });
    });

    it('should return null when student with studentId not found', async () => {
      // Arrange
      const studentId = 'non-existent-student-id';
      mockPrismaService.student.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findById(studentId);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { studentId }
      });
    });

    it('should throw error when database fails', async () => {
      // Arrange
      const studentId = 'student-123';
      const dbError = new Error('Database connection failed');
      mockPrismaService.student.findUnique.mockRejectedValue(dbError);

      // Act & Assert
      await expect(repository.findById(studentId)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // FIND BY ACCOUNT ID
  // ============================================
  describe('findByAccountId', () => {
    it('should find student by accountId successfully', async () => {
      // Arrange
      const accountId = 'account-123';
      mockPrismaService.student.findUnique.mockResolvedValue(mockStudent);

      // Act
      const result = await repository.findByAccountId(accountId);

      // Assert
      expect(result).toEqual(mockStudent);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { accountId }
      });
    });

    it('should return null when student with accountId not found', async () => {
      // Arrange
      const accountId = 'non-existent-account-id';
      mockPrismaService.student.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findByAccountId(accountId);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { accountId }
      });
    });

    it('should throw error when database fails', async () => {
      // Arrange
      const accountId = 'account-123';
      const dbError = new Error('Database query error');
      mockPrismaService.student.findUnique.mockRejectedValue(dbError);

      // Act & Assert
      await expect(repository.findByAccountId(accountId)).rejects.toThrow('Database query error');
    });
  });

  // ============================================
  // FIND BY STUDENT CODE
  // ============================================
  describe('findByStudentCode', () => {
    it('should find student by studentCode successfully', async () => {
      // Arrange
      const studentCode = 'STU001';
      mockPrismaService.student.findUnique.mockResolvedValue(mockStudent);

      // Act
      const result = await repository.findByStudentCode(studentCode);

      // Assert
      expect(result).toEqual(mockStudent);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { studentCode }
      });
    });

    it('should return null when student with studentCode not found', async () => {
      // Arrange
      const studentCode = 'NON-EXISTENT-CODE';
      mockPrismaService.student.findUnique.mockResolvedValue(null);

      // Act
      const result = await repository.findByStudentCode(studentCode);

      // Assert
      expect(result).toBeNull();
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { studentCode }
      });
    });

    it('should throw error when database fails', async () => {
      // Arrange
      const studentCode = 'STU001';
      const dbError = new Error('Database connection timeout');
      mockPrismaService.student.findUnique.mockRejectedValue(dbError);

      // Act & Assert
      await expect(repository.findByStudentCode(studentCode)).rejects.toThrow('Database connection timeout');
    });
  });

  // ============================================
  // FIND ID BY ACCOUNT ID
  // ============================================
  describe('findIdByAccountId', () => {
    it('should return studentId when accountId exists', async () => {
      const accountId = 'account-123';
      mockPrismaService.student.findUnique.mockResolvedValue({ studentId: mockStudent.studentId });

      const result = await repository.findIdByAccountId(accountId);

      expect(result).toBe(mockStudent.studentId);
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { accountId },
        select: { studentId: true }
      });
    });

    it('should return null when accountId not found', async () => {
      const accountId = 'non-existent-account-id';
      mockPrismaService.student.findUnique.mockResolvedValue(null);

      const result = await repository.findIdByAccountId(accountId);

      expect(result).toBeNull();
      expect(mockPrismaService.student.findUnique).toHaveBeenCalledWith({
        where: { accountId },
        select: { studentId: true }
      });
    });

    it('should throw error when database fails', async () => {
      const accountId = 'account-123';
      const dbError = new Error('Database query error');
      mockPrismaService.student.findUnique.mockRejectedValue(dbError);

      await expect(repository.findIdByAccountId(accountId)).rejects.toThrow('Database query error');
    });
  });
});

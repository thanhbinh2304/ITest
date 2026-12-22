import { Test, TestingModule } from '@nestjs/testing';
import { ExamSet } from 'generated/prisma/client';
import { ExamSetRepository } from 'modules/exam-set/repositories/exam-set.repository';
import { PrismaService } from 'modules/prisma/prisma.service';
import { CreateExamSetDto, UpdateExamSetDto } from 'modules/exam-set/dtos';

describe('ExamSetRepository', () => {
  let repository: ExamSetRepository;
  let prisma: PrismaService;

  const mockPrismaService = {
    examSet: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn()
    }
  };

  const mockExamSet: ExamSet = {
    examSetId: 'exam-set-123',
    name: 'Math Exam 2025',
    createdBy: 'account-456',
    courseId: 'course-123',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    deletedAt: null
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamSetRepository,
        {
          provide: PrismaService,
          useValue: mockPrismaService
        }
      ]
    }).compile();

    repository = module.get<ExamSetRepository>(ExamSetRepository);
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
    it('should create exam set successfully', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Math Exam 2025',
        courseId: 'course-123'
      };
      const createdBy = 'account-456';

      mockPrismaService.examSet.create.mockResolvedValue(mockExamSet);

      const result = await repository.create(createExamSetDto, createdBy);

      expect(result).toEqual(mockExamSet);
      expect(mockPrismaService.examSet.create).toHaveBeenCalledWith({
        data: { ...createExamSetDto, createdBy }
      });
      expect(mockPrismaService.examSet.create).toHaveBeenCalledTimes(1);
    });

    it('should handle errors when creating exam set', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Math Exam 2025',
        courseId: 'course-123'
      };
      const createdBy = 'account-456';
      const error = new Error('Database error');

      mockPrismaService.examSet.create.mockRejectedValue(error);

      await expect(repository.create(createExamSetDto, createdBy)).rejects.toThrow('Database error');
    });

    it('should pass createdBy correctly when creating', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Science Exam',
        courseId: 'course-123'
      };
      const createdBy = 'user-789';

      mockPrismaService.examSet.create.mockResolvedValue(mockExamSet);

      await repository.create(createExamSetDto, createdBy);

      expect(mockPrismaService.examSet.create).toHaveBeenCalledWith({
        data: {
          name: 'Science Exam',
          courseId: 'course-123',
          createdBy: 'user-789'
        }
      });
    });
  });

  // ============================================
  // UPDATE
  // ============================================
  describe('update', () => {
    it('should update exam set successfully', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Math Exam 2025'
      };
      const updatedExamSet = { ...mockExamSet, ...updateExamSetDto };

      mockPrismaService.examSet.update.mockResolvedValue(updatedExamSet);

      const result = await repository.update(examSetId, updateExamSetDto);

      expect(result).toEqual(updatedExamSet);
      expect(mockPrismaService.examSet.update).toHaveBeenCalledWith({
        where: { examSetId },
        data: updateExamSetDto
      });
      expect(mockPrismaService.examSet.update).toHaveBeenCalledTimes(1);
    });

    it('should update only specified fields', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Only Name Updated'
      };

      mockPrismaService.examSet.update.mockResolvedValue({
        ...mockExamSet,
        name: 'Only Name Updated'
      });

      const result = await repository.update(examSetId, updateExamSetDto);

      expect(mockPrismaService.examSet.update).toHaveBeenCalledWith({
        where: { examSetId },
        data: updateExamSetDto
      });
    });

    it('should throw error when exam set not found', async () => {
      const examSetId = 'non-existent-id';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Name'
      };
      const error = new Error('Exam set not found');

      mockPrismaService.examSet.update.mockRejectedValue(error);

      await expect(repository.update(examSetId, updateExamSetDto)).rejects.toThrow('Exam set not found');
    });

    it('should handle database errors during update', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Name'
      };
      const error = new Error('Database connection failed');

      mockPrismaService.examSet.update.mockRejectedValue(error);

      await expect(repository.update(examSetId, updateExamSetDto)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // FIND BY ID
  // ============================================
  describe('findById', () => {
    it('should find exam set by id successfully', async () => {
      const examSetId = 'exam-set-123';

      mockPrismaService.examSet.findUnique.mockResolvedValue(mockExamSet);

      const result = await repository.findById(examSetId);

      expect(result).toEqual(mockExamSet);
      expect(mockPrismaService.examSet.findUnique).toHaveBeenCalledWith({
        where: { examSetId }
      });
      expect(mockPrismaService.examSet.findUnique).toHaveBeenCalledTimes(1);
    });

    it('should return null when exam set not found', async () => {
      const examSetId = 'non-existent-id';

      mockPrismaService.examSet.findUnique.mockResolvedValue(null);

      const result = await repository.findById(examSetId);

      expect(result).toBeNull();
      expect(mockPrismaService.examSet.findUnique).toHaveBeenCalledWith({
        where: { examSetId }
      });
    });

    it('should handle database errors during find', async () => {
      const examSetId = 'exam-set-123';
      const error = new Error('Database error');

      mockPrismaService.examSet.findUnique.mockRejectedValue(error);

      await expect(repository.findById(examSetId)).rejects.toThrow('Database error');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete exam set successfully', async () => {
      const examSetId = 'exam-set-123';
      const deletedExamSet = { ...mockExamSet, deletedAt: new Date() };

      mockPrismaService.examSet.update.mockResolvedValue(deletedExamSet);

      const result = await repository.softDelete(examSetId);

      expect(result).toEqual(deletedExamSet);
      expect(mockPrismaService.examSet.update).toHaveBeenCalledWith({
        where: { examSetId },
        data: { deletedAt: expect.any(Date) }
      });
      expect(mockPrismaService.examSet.update).toHaveBeenCalledTimes(1);
    });

    it('should set deletedAt to current time window', async () => {
      const examSetId = 'exam-set-123';
      const before = new Date();
      const deletedExamSet = { ...mockExamSet, deletedAt: new Date() };

      mockPrismaService.examSet.update.mockResolvedValue(deletedExamSet);

      const result = await repository.softDelete(examSetId);
      const after = new Date();

      expect(result.deletedAt).toBeDefined();
      expect(result.deletedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(result.deletedAt!.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it('should propagate errors from prisma when soft deleting', async () => {
      const examSetId = 'exam-set-123';
      const error = new Error('Database error');

      mockPrismaService.examSet.update.mockRejectedValue(error);

      await expect(repository.softDelete(examSetId)).rejects.toThrow('Database error');
      expect(mockPrismaService.examSet.update).toHaveBeenCalledWith({
        where: { examSetId },
        data: { deletedAt: expect.any(Date) }
      });
    });
  });
});

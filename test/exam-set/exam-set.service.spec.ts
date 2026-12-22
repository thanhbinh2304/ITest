import { Test, TestingModule } from '@nestjs/testing';
import { ExamSet, ExamSetStatus } from 'generated/prisma/client';
import { ExamSetService } from 'modules/exam-set/services/exam-set.service';
import { ExamSetRepository } from 'modules/exam-set/repositories/exam-set.repository';
import { RoleService } from 'modules/role/services/role.service';
import { CreateExamSetDto, UpdateExamSetDto } from 'modules/exam-set/dtos';

describe('ExamSetService', () => {
  let service: ExamSetService;
  let repository: ExamSetRepository;

  const mockExamSetRepository = {
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
    softDelete: jest.fn()
  };

  const mockRoleService = {
    getRoleByIdOrThrow: jest.fn(),
    findRoleIdByName: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn()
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
        ExamSetService,
        {
          provide: ExamSetRepository,
          useValue: mockExamSetRepository
        },
        {
          provide: RoleService,
          useValue: mockRoleService
        }
      ]
    }).compile();

    service = module.get<ExamSetService>(ExamSetService);
    repository = module.get<ExamSetRepository>(ExamSetRepository);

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
    it('should create exam set successfully', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Math Exam 2025',
        courseId: 'course-123'
      };
      const accountInfo = { accountId: 'account-456', roleName: 'STUDENT' };
      mockExamSetRepository.create.mockResolvedValue(mockExamSet);

      const result = await service.create(createExamSetDto, accountInfo);

      expect(result).toEqual(mockExamSet);
      expect(mockExamSetRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Math Exam 2025' }),
        'account-456'
      );
      expect(mockExamSetRepository.create).toHaveBeenCalledTimes(1);
    });

    it('should return created exam set with all properties', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Science Exam',
        courseId: 'course-123'
      };
      const accountInfo = { accountId: 'account-789', roleName: 'TEACHER' };
      const createdExamSet = {
        ...mockExamSet,
        examSetId: 'exam-set-456',
        name: 'Science Exam',
        createdBy: 'account-789'
      };
      mockExamSetRepository.create.mockResolvedValue(createdExamSet);

      const result = await service.create(createExamSetDto, accountInfo);

      expect(result.examSetId).toBeDefined();
      expect(result.name).toBe('Science Exam');
      expect(result.createdBy).toBe('account-789');
    });

    it('should handle repository errors when creating', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Math Exam 2025',
        courseId: 'course-123'
      };
      const accountInfo = { accountId: 'account-456', roleName: 'STUDENT' };
      const error = new Error('Database error');
      mockExamSetRepository.create.mockRejectedValue(error);

      await expect(service.create(createExamSetDto, accountInfo)).rejects.toThrow('Database error');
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

      mockExamSetRepository.update.mockResolvedValue(updatedExamSet);

      const result = await service.update(examSetId, updateExamSetDto);

      expect(result).toEqual(updatedExamSet);
      expect(mockExamSetRepository.update).toHaveBeenCalledWith(examSetId, updateExamSetDto);
      expect(mockExamSetRepository.update).toHaveBeenCalledTimes(1);
    });

    it('should update only specified fields', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'New Name'
      };
      const updatedExamSet = { ...mockExamSet, name: 'New Name' };

      mockExamSetRepository.update.mockResolvedValue(updatedExamSet);

      const result = await service.update(examSetId, updateExamSetDto);

      expect(result.name).toBe('New Name');
      expect(mockExamSetRepository.update).toHaveBeenCalledWith(examSetId, updateExamSetDto);
    });

    it('should handle not found error when updating', async () => {
      const examSetId = 'non-existent-id';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Name'
      };
      const error = new Error('Exam set not found');

      mockExamSetRepository.update.mockRejectedValue(error);

      await expect(service.update(examSetId, updateExamSetDto)).rejects.toThrow('Exam set not found');
    });

    it('should handle repository errors when updating', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Name'
      };
      const error = new Error('Database connection failed');

      mockExamSetRepository.update.mockRejectedValue(error);

      await expect(service.update(examSetId, updateExamSetDto)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // FIND BY ID
  // ============================================
  describe('findById', () => {
    it('should find exam set by id successfully', async () => {
      const examSetId = 'exam-set-123';

      mockExamSetRepository.findById.mockResolvedValue(mockExamSet);

      const result = await service.findById(examSetId);

      expect(result).toEqual(mockExamSet);
      expect(mockExamSetRepository.findById).toHaveBeenCalledWith(examSetId);
      expect(mockExamSetRepository.findById).toHaveBeenCalledTimes(1);
    });

    it('should return exam set with all properties', async () => {
      const examSetId = 'exam-set-123';

      mockExamSetRepository.findById.mockResolvedValue(mockExamSet);

      const result = await service.findById(examSetId);

      expect(result).not.toBeNull();
      const found = result as ExamSet;
      expect(found.examSetId).toBe('exam-set-123');
      expect(found.name).toBe('Math Exam 2025');
      expect(found.createdBy).toBe('account-456');
      expect(found.createdAt).toBeDefined();
      expect(found.updatedAt).toBeDefined();
    });

    it('should return null when exam set not found', async () => {
      const examSetId = 'non-existent-id';

      mockExamSetRepository.findById.mockResolvedValue(null);

      const result = await service.findById(examSetId);

      expect(result).toBeNull();
      expect(mockExamSetRepository.findById).toHaveBeenCalledWith(examSetId);
    });

    it('should handle repository errors when finding', async () => {
      const examSetId = 'exam-set-123';
      const error = new Error('Database error');

      mockExamSetRepository.findById.mockRejectedValue(error);

      await expect(service.findById(examSetId)).rejects.toThrow('Database error');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete exam set successfully', async () => {
      const examSetId = 'exam-set-123';
      const deletedExamSet = { ...mockExamSet, deletedAt: new Date() };

      mockExamSetRepository.softDelete.mockResolvedValue(deletedExamSet);

      const result = await service.softDelete(examSetId);

      expect(result).toEqual(deletedExamSet);
      expect(mockExamSetRepository.softDelete).toHaveBeenCalledWith(examSetId);
      expect(mockExamSetRepository.softDelete).toHaveBeenCalledTimes(1);
    });

    it('should set deletedAt when soft deleting', async () => {
      const examSetId = 'exam-set-123';
      const deletedExamSet = { ...mockExamSet, deletedAt: new Date() };

      mockExamSetRepository.softDelete.mockResolvedValue(deletedExamSet);

      const result = await service.softDelete(examSetId);

      expect(result.deletedAt).toBeDefined();
      expect(result.deletedAt).toBeInstanceOf(Date);
    });

    it('should propagate errors when soft delete fails', async () => {
      const examSetId = 'exam-set-123';
      const error = new Error('Database error');

      mockExamSetRepository.softDelete.mockRejectedValue(error);

      await expect(service.softDelete(examSetId)).rejects.toThrow('Database error');
      expect(mockExamSetRepository.softDelete).toHaveBeenCalledWith(examSetId);
    });
  });
});

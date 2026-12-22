// student.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { StudentService } from 'modules/student/services/student.service';
import { StudentRepository } from 'modules/student/repositories/student.repository';

describe('StudentService', () => {
  let service: StudentService;
  let studentRepository: StudentRepository;

  const mockStudentRepository = {
    findById: jest.fn(),
    findByAccountId: jest.fn(),
    findByStudentCode: jest.fn(),
    findIdByAccountId: jest.fn()
  };

  const mockHttpService = {
    post: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentService,
        {
          provide: StudentRepository,
          useValue: mockStudentRepository
        },
        {
          provide: HttpService,
          useValue: mockHttpService
        }
      ]
    }).compile();

    service = module.get<StudentService>(StudentService);
    studentRepository = module.get<StudentRepository>(StudentRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // BASIC SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
      expect(studentRepository).toBeDefined();
    });
  });

  // ============================================
  // GET ID BY ACCOUNT ID
  // ============================================
  describe('getIdByAccountId', () => {
    it('should return studentId when accountId exists', async () => {
      const accountId = 'account-123';
      mockStudentRepository.findIdByAccountId.mockResolvedValue('student-123');

      const result = await service.getIdByAccountId(accountId);

      expect(result).toBe('student-123');
      expect(mockStudentRepository.findIdByAccountId).toHaveBeenCalledWith(accountId);
    });

    it('should return null when accountId not found', async () => {
      const accountId = 'non-existent-account-id';
      mockStudentRepository.findIdByAccountId.mockResolvedValue(null);

      const result = await service.getIdByAccountId(accountId);

      expect(result).toBeNull();
      expect(mockStudentRepository.findIdByAccountId).toHaveBeenCalledWith(accountId);
    });

    it('should throw error when repository fails', async () => {
      const accountId = 'account-123';
      mockStudentRepository.findIdByAccountId.mockRejectedValue(new Error('Repository error'));

      await expect(service.getIdByAccountId(accountId)).rejects.toThrow('Repository error');
    });
  });
});

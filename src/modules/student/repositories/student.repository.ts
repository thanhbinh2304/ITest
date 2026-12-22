import { Injectable } from '@nestjs/common';
import { Prisma, Student } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { StudentSearchDto } from '../dtos/student-search.dto';

@Injectable()
export class StudentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(studentId: string): Promise<Student | null> {
    return await this.prisma.student.findUnique({
      where: { studentId }
    });
  }

  async findByAccountId(accountId: string): Promise<Student | null> {
    return await this.prisma.student.findUnique({
      where: { accountId }
    });
  }

  async findByStudentCode(studentCode: string): Promise<Student | null> {
    return await this.prisma.student.findUnique({
      where: { studentCode }
    });
  }

  async findStudentCodeByStudentId(studentId: string): Promise<string | null> {
    const student = await this.prisma.student.findUnique({
      where: { studentId },
      select: { studentCode: true }
    });

    return student?.studentCode ?? null;
  }

  async findIdByAccountId(accountId: string): Promise<string | null> {
    const student = await this.prisma.student.findUnique({
      where: { accountId },
      select: { studentId: true }
    });
    return student ? student.studentId : null;
  }

  async findExistingStudentCodes(studentCodes: string[]): Promise<{ studentCode: string; studentId: string }[] | []> {
    if (studentCodes.length === 0) return [];

    const normalizedCodes = Array.from(new Set(studentCodes.map((code) => code?.trim()).filter(Boolean)));
    if (normalizedCodes.length === 0) return [];

    return await this.prisma.student.findMany({
      where: {
        OR: normalizedCodes.map((code) => ({
          studentCode: {
            equals: code,
            mode: 'insensitive'
          }
        }))
      },
      select: { studentCode: true, studentId: true }
    });
  }

  private buildWhere(query: StudentSearchDto): Prisma.StudentWhereInput {
    const { search, gender } = query;

    return {
      ...(search && {
        OR: [
          { studentCode: { contains: search, mode: 'insensitive' } },
          { account: { profile: { fullName: { contains: search, mode: 'insensitive' } } } }
        ]
      }),
      ...(gender && {
        account: { profile: { gender } }
      })
    };
  }

  async findMany(query: StudentSearchDto) {
    const { skip, limit, sortOrder } = query;
    const where = this.buildWhere(query);

    return this.prisma.student.findMany({
      where,
      skip,
      take: limit,
      orderBy: { account: { profile: { fullName: sortOrder } } },
      select: {
        studentId: true,
        studentCode: true,
        account: {
          select: {
            profile: {
              select: {
                fullName: true,
                dateOfBirth: true,
                gender: true
              }
            }
          }
        }
      }
    });
  }

  async count(query: StudentSearchDto) {
    return this.prisma.student.count({
      where: this.buildWhere(query)
    });
  }
}

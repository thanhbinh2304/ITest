import { UserRole } from 'common/enums';
import { Roles } from 'common/decorators';
import { Body, Controller, Delete, Post, UploadedFile } from '@nestjs/common';
import { FileUploadInterceptor, PdfUploadInterceptor } from 'common/interceptors';
import { env } from 'config';
import { ApiBearerAuth } from '@nestjs/swagger';
import { SwaggerDoc } from 'common/swagger';

import { StorageService } from '../services/storage.service';
import { DeleteDto, SignedUrlDto } from '../dtos';

@ApiBearerAuth()
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  // @Post('exam-pdf')
  // @PdfUploadInterceptor()
  // async uploadExamPdf(@UploadedFile() file: Express.Multer.File, @Body('folder') folder?: string) {
  //   return this.storageService.uploadFile(file, env.SUPABASE_STORAGE_BUCKET_EXAM, { folder });
  // }

  @SwaggerDoc({
    summary: 'Delete exam PDF',
    description: 'Delete an exam PDF file from the exam bucket.',
    bodyType: DeleteDto,
    status: 200
  })
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Delete('exam-pdf')
  async deleteExamPdf(@Body('filePath') filePath: string) {
    return this.storageService.deleteFile(filePath, env.SUPABASE_STORAGE_BUCKET_EXAM);
  }
  @Roles(UserRole.STUDENT)
  @Post('student-answer-file')
  @FileUploadInterceptor()
  async uploadStudentAnswerFile(@UploadedFile() file: Express.Multer.File) {
    return this.storageService.uploadFile(file, env.SUPABASE_STORAGE_BUCKET_EXAM, { folder: 'student_answer' });
  }

  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @Post('exam-pdf-exams')
  @PdfUploadInterceptor()
  async uploadExamPdfExams(@UploadedFile() file: Express.Multer.File) {
    return this.storageService.uploadFile(file, env.SUPABASE_STORAGE_BUCKET_EXAM, { folder: 'exams' });
  }

  @SwaggerDoc({
    summary: 'Get signedUrl',
    bodyType: SignedUrlDto,
    status: 200
  })
  @Post('signed-url')
  async getSignedUrl(@Body() dto: SignedUrlDto) {
    return this.storageService.getSignedUrl(dto);
  }

  // @Post('image')
  // @ImageUploadInterceptor('image', 5120) // 5MB
  // async uploadImage(@UploadedFile() file: Express.Multer.File, @Body('folder') folder?: string) {
  //   if (!file) throw new BadRequestException('Vui lòng upload ảnh!');
  //   return this.storageService.uploadFile(file, { folder });
  // }

  // @Post('excel')
  // @ExcelUploadInterceptor('document', 10240) // 10MB
  // async uploadExcel(@UploadedFile() file: Express.Multer.File, @Body('folder') folder?: string) {
  //   if (!file) throw new BadRequestException('Vui lòng upload file Excel!');
  //   return this.storageService.uploadFile(file, { folder });
  // }
}

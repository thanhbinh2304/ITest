import { Injectable } from '@nestjs/common';
import { CustomLogger } from 'logger/logger.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CloudinaryService } from 'modules/cloudinary/cloudinary.service';
import { CLOUDINARY_FOLDERS } from 'common/constants';
import { StorageService } from 'modules/storage/services/storage.service';
import { env } from 'config';
import { ExamService } from 'modules/exam/services/exam.service';
import { ProfileService } from 'modules/profile/services/profile.service';
@Injectable()
export class TaskService {
  constructor(
    private readonly logger: CustomLogger,
    private readonly cloudinaryService: CloudinaryService,
    private readonly profileService: ProfileService,
    private readonly storageService: StorageService,
    private readonly examService: ExamService
  ) {}

  /**
   * Chạy job sau mỗi 2AM xóa các avatar rác trên cloudinary
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async deleteOrphanedAvatars() {
    try {
      this.logger.log('[Task] Starting deleteOrphanedAvatars task...');

      // 1. Lấy tất cả publicId có trong bảng profile
      const validPublicIds = await this.profileService.getAllPublicIds();
      const validPublicIdsSet = new Set(validPublicIds.filter((id) => id !== null));

      this.logger.debug(`Found ${validPublicIdsSet.size} valid publicIds in profiles`);

      // 2. List tất cả ảnh trong folder avatar từ Cloudinary
      const avatarFolder = CLOUDINARY_FOLDERS.AVATAR;
      const allCloudinaryFiles = await this.cloudinaryService.listResourcesByFolder(avatarFolder);

      this.logger.debug(`Found ${allCloudinaryFiles.length} files in Cloudinary folder "${avatarFolder}"`);

      // 3. Tìm những file nào không có trong DB (mồ côi)
      const orphanedFiles = allCloudinaryFiles.filter((file) => !validPublicIdsSet.has(file.public_id));

      if (orphanedFiles.length === 0) {
        this.logger.log('[Task] No orphaned avatars found');
        return;
      }

      this.logger.warn(`Found ${orphanedFiles.length} orphaned avatar files to delete`);

      // 4. Xóa những file mồ côi
      const orphanedPublicIds = orphanedFiles.map((file) => ({
        publicId: file.public_id,
        resourceType: 'image' as const
      }));

      await this.cloudinaryService.deleteMany(orphanedPublicIds);

      this.logger.log(`[Task] Successfully deleted ${orphanedPublicIds.length} orphaned avatar files`);
    } catch (error) {
      this.logger.error('[Task] Error in deleteOrphanedAvatars:', error);
    }
  }

  /**
   * Xóa các file rác trên storage supabase
   */
  @Cron('0 3 * * *')
  async deleteOrphanExamFiles() {
    this.logger.log('Bắt đầu cronjob xóa file đề thi rác');
    const t0 = Date.now();

    try {
      // 1. Lấy tất cả objectKey hợp lệ trong DB
      const exams = await this.examService.findAllObjectKeys();
      const validKeys = new Set(exams.map((e) => e.objectKey));
      this.logger.log(`Tìm thấy ${validKeys.size} objectKey hợp lệ trong DB`);

      // 2. Lấy toàn bộ file trong bucket — list theo prefix từng folder
      const allFiles = await this.listAllFiles();
      this.logger.log(`Tìm thấy ${allFiles.length} file trong bucket`);

      // 3. Tìm file rác
      const orphanFiles = allFiles.filter((file) => !validKeys.has(file));
      this.logger.log(`Phát hiện ${orphanFiles.length} file rác cần xóa`);

      if (orphanFiles.length === 0) {
        this.logger.log('Không có file rác cần xóa');
        return;
      }

      // 4. Xóa song song theo batch — tránh quá tải
      const batchSize = 10;
      let deletedCount = 0;
      let failedCount = 0;

      for (let i = 0; i < orphanFiles.length; i += batchSize) {
        const batch = orphanFiles.slice(i, i + batchSize);
        const results = await Promise.allSettled(
          batch.map((file) =>
            this.storageService.deleteFile(file, env.SUPABASE_STORAGE_BUCKET_EXAM, { throwError: false })
          )
        );

        results.forEach((result, idx) => {
          if (result.status === 'fulfilled') {
            deletedCount++;
          } else {
            failedCount++;
            this.logger.warn(`Xóa file thất bại: ${batch[idx]}`, result.reason);
          }
        });
      }

      this.logger.log(
        `Hoàn thành — Đã xóa: ${deletedCount}, Thất bại: ${failedCount}, Thời gian: ${Date.now() - t0}ms`
      );
    } catch (error) {
      this.logger.error('Cronjob xóa file đề thi rác thất bại', error);
    }
  }

  /**
   * List toàn bộ file trong bucket kể cả file trong folder con
   */
  private async listAllFiles(prefix = ''): Promise<string[]> {
    const allFiles: string[] = [];
    let offset = 0;
    const limit = 1000;

    while (true) {
      const { data, error } = await this.storageService
        .getSupabase()
        .storage.from(env.SUPABASE_STORAGE_BUCKET_EXAM)
        .list(prefix, { limit, offset });

      if (error || !data || data.length === 0) break;

      for (const item of data) {
        const fullPath = prefix ? `${prefix}/${item.name}` : item.name;

        if (item.metadata === null) {
          // Là folder → đệ quy vào trong
          const subFiles = await this.listAllFiles(fullPath);
          allFiles.push(...subFiles);
        } else {
          // Là file
          allFiles.push(fullPath);
        }
      }

      if (data.length < limit) break;
      offset += limit;
    }

    return allFiles;
  }
}

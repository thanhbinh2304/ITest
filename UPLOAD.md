# Upload Management System

## Tổng quan

Hệ thống quản lý upload file được chia thành 2 storage chính:
- **Supabase Storage**: Lưu trữ file private (chỉ giảng viên có thể truy cập)
- **Cloudinary**: Lưu trữ file public (toàn bộ người dùng có thể truy cập)

---

## 1. Supabase Storage (Private Files)

### Mục đích
Lưu trữ các file **private** mà chỉ có **giảng viên** mới có quyền truy cập.

### File được lưu trữ
- **Ảnh đề thi** (exam questions images)
- Các tài liệu riêng tư khác

### Cách hoạt động

#### Upload
```typescript
// StorageController
@Post('exam-pdf')
@PdfUploadInterceptor()
async uploadExamPdf(
  @UploadedFile() file: Express.Multer.File,
  @Body('folder') folder?: string
) {
  return this.storageService.uploadFile(
    file,
    env.SUPABASE_STORAGE_BUCKET_EXAM,
    { folder }
  );
}
```

**Response:**
```json
{
  "objectKey": "exam_sets/2024/uuid-123.pdf",
  "signedUrl": "https://supabase.../object/sign/..."
}
```

#### Lấy file (Signed URL)
- File được bảo vệ bởi **Supabase Storage policies**
- Chỉ có **role hợp lệ** mới có thể truy cập
- URL có **thời hạn** (`SUPABASE_SIGNED_URL_EXPIRES_IN`)

```typescript
// Lấy signed URL với expiration time
const signedUrl = await this.storageService.getSignedUrl(
  'exam_sets/2024/uuid-123.pdf',
  3600, // 1 hour
  env.SUPABASE_STORAGE_BUCKET_EXAM
);
```

---

## 2. Cloudinary (Public Files)

### Mục đích
Lưu trữ các file **public** mà toàn bộ người dùng có thể truy cập.

### File được lưu trữ
- **Avatar** (user profile images)
- **Ảnh hệ thống** (system images)
- **Ảnh bài tập** (exercise images)
- **Audio bài tập** (exercise audio)
- **Video bài tập** (exercise videos)

### Cách hoạt động

#### Upload
```typescript
// CloudinaryController
@Post('media')
@MediaUploadInterceptor()
async uploadImages(
  @UploadedFile() file: Express.Multer.File,
  @Body('folder') folder: string
) {
  return this.cloudinaryService.uploadMedia(file, folder);
}
```

**Response:**
```json
{
  "public_id": "itest_uploads/vzqzdng6gu3unuoinlvl",
  "secure_url": "https://res.cloudinary.com/...",
  "resource_type": "image",
  "format": "jpg"
}
```

#### Lấy file
- URL **công khai**, không cần authentication
- Có thể **cache** ở browser/CDN
- Tối ưu hóa tự động qua Cloudinary

```typescript
// Sử dụng trực tiếp URL
const imageUrl = result.secure_url; // https://res.cloudinary.com/...
```

### Loại file được hỗ trợ
- **Images**: JPEG, PNG, WebP, GIF
- **Audio**: MP3, WAV, OGG, M4A, WebM
- **Video**: MP4, WebM, OGG

---

## 3. So sánh

| Tiêu chí | Supabase Storage | Cloudinary |
|----------|------------------|-----------|
| **Bảo mật** | Private, cần authentication | Public |
| **Truy cập** | Chỉ giảng viên (JWT) | Tất cả người dùng |
| **URL** | Signed URL (có expiration) | Direct URL (không expiration) |
| **File loại** | PDF, Documents | Images, Audio, Video |
| **CDN** | Có (tùy chọn) | Có (built-in) |
| **Xóa file** | `deleteFile()` | `deleteMedia()` |
| **Di chuyển file** | `moveFile()` | Không hỗ trợ |

---

## 4. Upload Flow

### Ảnh đề thi (Private - Supabase)
```
Giảng viên upload
    ↓
StorageService.uploadFile()
    ↓
Supabase Storage
    ↓
Lưu objectKey
    ↓
Chỉ giảng viên xem được (qua signed URL)
```

### Avatar / Ảnh hệ thống (Public - Cloudinary)
```
User upload
    ↓
CloudinaryService.uploadMedia()
    ↓
Cloudinary
    ↓
Trả về secure_url
    ↓
Tất cả user xem được (direct URL)
```

---

## 5. API Endpoints

### Supabase Storage
```bash
# Upload
POST /api/v1/storage/exam-pdf
Body: { file, folder }

# Delete
DELETE /api/v1/storage/exam-pdf
Body: { filePath }
```

### Cloudinary
```bash
# Upload
POST /api/v1/cloudinaries/media
Body: { file, folder }

# Delete
DELETE /api/v1/cloudinaries/media
Body: {publicId, resourceType}
```

---

## 6. Configuration

### Environment Variables
```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_STORAGE_BUCKET_EXAM=exam_bucket
SUPABASE_SIGNED_URL_EXPIRES_IN=3600

# Cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

---

## 7. Best Practices

### Supabase Storage
- ✅ Luôn kiểm tra role trước khi lấy signed URL
- ✅ Set thời hạn hợp lý cho signed URL (1-24 hours)
- ✅ Implement cleanup job để xóa file cũ
- ✅ Dùng folder structure rõ ràng: `exam_sets/year/uuid.pdf`

### Cloudinary
- ✅ Tối ưu hóa ảnh tự động (width, quality)
- ✅ Sử dụng responsive images
- ✅ Implement soft delete (lưu public_id để khôi phục)
- ✅ Dùng transformation URLs: `cloudinary.com/.../w_300,h_300/...`

---

## 8. Error Handling

### Supabase
```typescript
// Có thể throw exception
await storageService.deleteFile(filePath, bucket);

// Hoặc không throw exception (silent)
await storageService.deleteFile(filePath, bucket, { throwError: false });
```

### Cloudinary
```typescript
// Kiểm tra kết quả delete
const result = await cloudinaryService.deleteMedia(publicId);
if (!result.success) {
  // Xử lý lỗi
}
```
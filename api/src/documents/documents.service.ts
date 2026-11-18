import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Document,
  DocumentStatus,
  DocumentType,
} from './entities/document.entity';
import {
  UserDocument,
  UserDocumentAccess,
} from './entities/user-document.entity';
import { UploadDocumentDto } from './dto/upload-documents.dto';
import { UpdateDocumentDto } from './dto/update-documents.dto';
import { ReviewDocumentDto } from './dto/review-documents.dto';
import { QueryDocumentDto } from './dto/query-documents.dto';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { NotificationsService } from '../notifications/notifications.service';
import { assertFileSignature } from '../common/utils/file-signature.util';

import { paginate } from '../common/utils/paginate.util';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
const ALLOWED_MIME_TYPES: string[] = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(Document)
    private readonly documentRepo: Repository<Document>,

    @InjectRepository(UserDocument)
    private readonly userDocumentRepo: Repository<UserDocument>,

    private readonly cloudinaryService: CloudinaryService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // UPLOAD
  // ─────────────────────────────────────────────────────────────

  async upload(
    userId: number,
    dto: UploadDocumentDto,
    file: Express.Multer.File,
  ): Promise<Document> {
    this.validateFile(file);

    if (dto.documentType === DocumentType.OTHER && !dto.customLabel) {
      throw new BadRequestException(
        'A custom label is required when document type is OTHER.',
      );
    }

    if (dto.documentType !== DocumentType.OTHER) {
      const existing = await this.documentRepo.findOne({
        where: {
          userId,
          documentType: dto.documentType,
          deletedAt: null as any,
        },
      });

      if (existing) {
        throw new ConflictException(
          `You already have a "${dto.documentType}" document. Use the replace endpoint to update it.`,
        );
      }
    }

    const uploadResult = await this.cloudinaryService.uploadDocument(
      file,
      'landfall/user_documents',
    );

    const document = this.documentRepo.create({
      userId,
      documentType: dto.documentType,
      customLabel: dto.customLabel ?? null,
      fileName: file.originalname,
      originalName: file.originalname,
      fileUrl: uploadResult.url,
      fileKey: uploadResult.publicId,
      mimeType: file.mimetype,
      fileSize: file.size,
      expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
      status: DocumentStatus.PENDING,
      isVerified: false,
    });

    const saved = await this.documentRepo.save(document);
    const pivot = this.userDocumentRepo.create({
      userId,
      documentId: saved.id,
      access: UserDocumentAccess.OWNER,
    });
    await this.userDocumentRepo.save(pivot);

    return this.findOneOrFail(saved.id);
  }

  // ─────────────────────────────────────────────────────────────
  // REPLACE
  // ─────────────────────────────────────────────────────────────

  async replace(
    id: number,
    userId: number,
    file: Express.Multer.File,
  ): Promise<Document> {
    this.validateFile(file);

    const document = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);

    // Upload the replacement first so a failed upload never destroys the
    // document the student already has on file.
    const previous = {
      key: document.fileKey,
      mimeType: document.mimeType,
      url: document.fileUrl,
    };
    const uploadResult = await this.cloudinaryService.uploadDocument(
      file,
      'landfall/user_documents',
    );

    document.fileName = file.originalname;
    document.originalName = file.originalname;
    document.fileUrl = uploadResult.url;
    document.fileKey = uploadResult.publicId;
    document.mimeType = file.mimetype;
    document.fileSize = file.size;
    document.status = DocumentStatus.PENDING;
    document.isVerified = false;
    document.adminRemarks = null;
    document.reviewedBy = null;
    document.reviewedAt = null;

    const saved = await this.documentRepo.save(document);

    if (previous.key) {
      await this.cloudinaryService.deleteDocument(
        previous.key,
        previous.mimeType,
        previous.url,
      );
    }

    return saved;
  }

  // ─────────────────────────────────────────────────────────────
  // DOWNLOAD (short-lived signed link)
  // ─────────────────────────────────────────────────────────────

  async getMyDownloadUrl(id: number, userId: number) {
    const document = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);
    return this.signedUrl(document);
  }

  async getAdminDownloadUrl(id: number) {
    const document = await this.findOneOrFail(id);
    return this.signedUrl(document);
  }

  private signedUrl(document: Document) {
    if (!document.fileKey) {
      throw new NotFoundException('This document has no stored file.');
    }

    // Legacy uploads are public assets; hand back their existing URL as-is.
    if (!this.cloudinaryService.isAuthenticatedAsset(document.fileUrl)) {
      return {
        fileName: document.originalName,
        mimeType: document.mimeType,
        url: document.fileUrl,
        expiresAt: null,
      };
    }

    return {
      fileName: document.originalName,
      mimeType: document.mimeType,
      ...this.cloudinaryService.getDocumentDownloadUrl(
        document.fileKey,
        document.mimeType,
      ),
    };
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Student)
  // ─────────────────────────────────────────────────────────────

  async findMyDocuments(
    userId: number,
    query: QueryDocumentDto,
  ): Promise<PaginatedResult<Document>> {
    const { documentType, status, page = 1, limit = 10 } = query;

    const qb = this.documentRepo
      .createQueryBuilder('document')
      .where('document.userId = :userId', { userId })
      .andWhere('document.deletedAt IS NULL');

    if (documentType)
      qb.andWhere('document.documentType = :documentType', { documentType });
    if (status) qb.andWhere('document.status = :status', { status });

    const [data, total] = await qb
      .orderBy('document.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findMyDocument(id: number, userId: number): Promise<Document> {
    const document = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);
    return document;
  }

  // ─────────────────────────────────────────────────────────────
  // UPDATE METADATA (Student)
  // ─────────────────────────────────────────────────────────────

  async update(
    id: number,
    userId: number,
    dto: UpdateDocumentDto,
  ): Promise<Document> {
    const document = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);

    if (document.status === DocumentStatus.APPROVED) {
      throw new ForbiddenException(
        'Approved documents cannot be edited. Please contact support.',
      );
    }

    if (dto.customLabel !== undefined) document.customLabel = dto.customLabel;
    if (dto.expiryDate !== undefined) {
      document.expiryDate = dto.expiryDate ? new Date(dto.expiryDate) : null;
    }

    return this.documentRepo.save(document);
  }

  // ─────────────────────────────────────────────────────────────
  // SOFT DELETE (Student)
  // ─────────────────────────────────────────────────────────────

  async remove(id: number, userId: number): Promise<{ message: string }> {
    const document = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);

    if (document.status === DocumentStatus.APPROVED) {
      throw new ForbiddenException('Approved documents cannot be deleted.');
    }

    await this.documentRepo.softDelete(id);
    if (document.fileKey) {
      await this.cloudinaryService.deleteDocument(
        document.fileKey,
        document.mimeType,
        document.fileUrl,
      );
    }
    return { message: `Document #${id} deleted successfully.` };
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Admin)
  // ─────────────────────────────────────────────────────────────

  async findAll(query: QueryDocumentDto): Promise<PaginatedResult<Document>> {
    const { documentType, status, userId, page = 1, limit = 10 } = query;

    const qb = this.documentRepo
      .createQueryBuilder('document')
      .leftJoinAndSelect('document.user', 'user')
      .where('document.deletedAt IS NULL');

    if (documentType)
      qb.andWhere('document.documentType = :documentType', { documentType });
    if (status) qb.andWhere('document.status = :status', { status });
    if (userId) qb.andWhere('document.userId = :userId', { userId });

    const [data, total] = await qb
      .orderBy('document.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findOneAdmin(id: number): Promise<Document> {
    return this.findOneOrFail(id, true);
  }

  // ─────────────────────────────────────────────────────────────
  // REVIEW (Admin) — notification fires AFTER save
  // ─────────────────────────────────────────────────────────────

  async review(
    id: number,
    dto: ReviewDocumentDto,
    adminId: number,
  ): Promise<Document> {
    const document = await this.findOneOrFail(id);

    if (dto.status === DocumentStatus.REJECTED && !dto.adminRemarks) {
      throw new BadRequestException(
        'Admin remarks are required for rejection.',
      );
    }

    document.status = dto.status;
    document.adminRemarks = dto.adminRemarks ?? null;
    document.reviewedBy = adminId;
    document.reviewedAt = new Date();
    document.isVerified = dto.status === DocumentStatus.APPROVED;

    // Save first — always notify after persisting
    const saved = await this.documentRepo.save(document);

    await this.notificationsService.notifyDocumentReviewed(
      saved.userId,
      saved.id,
      saved.documentType,
      dto.status === DocumentStatus.APPROVED ? 'approved' : 'rejected',
      dto.adminRemarks,
    );

    return saved;
  }

  // ─────────────────────────────────────────────────────────────
  // ADMIN SOFT DELETE
  // ─────────────────────────────────────────────────────────────

  async adminRemove(id: number): Promise<{ message: string }> {
    await this.findOneOrFail(id);
    await this.documentRepo.softDelete(id);
    return { message: `Document #${id} has been soft-deleted by admin.` };
  }

  // ─────────────────────────────────────────────────────────────
  // PIVOT TABLE
  // ─────────────────────────────────────────────────────────────

  async getUserDocumentPivots(documentId: number): Promise<UserDocument[]> {
    await this.findOneOrFail(documentId);
    return this.userDocumentRepo.find({
      where: { documentId },
      relations: ['user'],
    });
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ─────────────────────────────────────────────────────────────

  private async findOneOrFail(
    id: number,
    withRelations = false,
  ): Promise<Document> {
    const qb = this.documentRepo
      .createQueryBuilder('doc')
      .where('doc.id = :id', { id })
      .andWhere('doc.deletedAt IS NULL');

    if (withRelations) {
      qb.leftJoinAndSelect('doc.user', 'user');
    }

    const document = await qb.getOne();

    if (!document) {
      throw new NotFoundException(`Document #${id} not found.`);
    }

    return document;
  }

  private async verifyOwnership(
    userId: number,
    documentId: number,
  ): Promise<void> {
    const pivot = await this.userDocumentRepo.findOne({
      where: { userId, documentId, access: UserDocumentAccess.OWNER },
    });

    if (!pivot) {
      throw new ForbiddenException('Access denied.');
    }
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) throw new BadRequestException('No file uploaded.');
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(`Invalid file type: ${file.mimetype}`);
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('File size exceeds 10MB limit.');
    }
    assertFileSignature(file);
  }
}

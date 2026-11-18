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
  Recommendation,
  RecommendationStatus,
} from './entities/recommendation.entity';
import { CreateRecommendationDto } from '../recommendations/dto/create-recommendation.dto';
import { UpdateRecommendationDto } from '../recommendations/dto/update-recommendation.dto';
import { UpdateRecommendationStatusDto } from '../recommendations/dto/update-recommendation-status.dto';
import { QueryRecommendationDto } from '../recommendations/dto/query-recommendation.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { toPublicUser } from '../common/utils/public-user.util';

import { paginate } from '../common/utils/paginate.util';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
@Injectable()
export class RecommendationsService {
  constructor(
    @InjectRepository(Recommendation)
    private readonly recommendationRepo: Repository<Recommendation>,

    private readonly notificationsService: NotificationsService,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // CREATE (Admin) — notification fires AFTER save
  // ─────────────────────────────────────────────────────────────

  async create(
    recommenderId: number,
    dto: CreateRecommendationDto,
  ): Promise<Recommendation> {
    if (dto.applicationId) {
      const existing = await this.recommendationRepo.findOne({
        where: {
          applicantId: dto.applicantId,
          applicationId: dto.applicationId,
          recommenderId,
        },
      });

      if (existing) {
        throw new ConflictException(
          'A recommendation from you already exists for this applicant and application.',
        );
      }
    }

    const recommendation = this.recommendationRepo.create({
      applicantId: dto.applicantId,
      recommenderId,
      applicationId: dto.applicationId ?? null,
      recommendationType: dto.recommendationType,
      note: dto.note,
      visibleToStudent: dto.visibleToStudent ?? true,
      adminNotes: dto.adminNotes ?? null,
      status: RecommendationStatus.PENDING,
    });

    // Save first, then notify
    const saved = await this.recommendationRepo.save(recommendation);

    if (saved.visibleToStudent) {
      await this.notificationsService.notifyRecommendationAdded(
        saved.applicantId,
        saved.id,
      );
    }

    return this.findOneOrFail(saved.id, true);
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Student — only visible ones)
  // ─────────────────────────────────────────────────────────────

  async findMyRecommendations(
    applicantId: number,
    query: QueryRecommendationDto,
  ): Promise<PaginatedResult<Recommendation>> {
    const {
      status,
      recommendationType,
      applicationId,
      page = 1,
      limit = 10,
    } = query;

    const qb = this.recommendationRepo
      .createQueryBuilder('rec')
      .leftJoin('rec.recommender', 'recommender')
      .addSelect([
        'recommender.id',
        'recommender.firstName',
        'recommender.lastName',
      ])
      .where('rec.applicant_id = :applicantId', { applicantId })
      .andWhere('rec.visible_to_student = :visible', { visible: true })
      .andWhere('rec.deleted_at IS NULL');

    if (status) qb.andWhere('rec.status = :status', { status });
    if (recommendationType) {
      qb.andWhere('rec.recommendation_type = :recommendationType', {
        recommendationType,
      });
    }
    if (applicationId) {
      qb.andWhere('rec.application_id = :applicationId', { applicationId });
    }

    const [data, total] = await qb
      .orderBy('rec.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findMyRecommendation(
    id: number,
    applicantId: number,
  ): Promise<Recommendation> {
    const recommendation = await this.findOneOrFail(id, true);

    if (recommendation.applicantId !== applicantId) {
      throw new ForbiddenException(
        'You do not have access to this recommendation.',
      );
    }

    if (!recommendation.visibleToStudent) {
      throw new ForbiddenException(
        'This recommendation is not visible to you.',
      );
    }

    // Students may see who wrote it, but not that person's contact details.
    recommendation.recommender = toPublicUser(
      recommendation.recommender,
    ) as unknown as typeof recommendation.recommender;
    recommendation.applicant =
      undefined as unknown as typeof recommendation.applicant;

    return recommendation;
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Admin — all)
  // ─────────────────────────────────────────────────────────────

  async findAll(
    query: QueryRecommendationDto,
  ): Promise<PaginatedResult<Recommendation>> {
    const {
      status,
      recommendationType,
      applicationId,
      applicantId,
      recommenderId,
      page = 1,
      limit = 10,
    } = query;

    const qb = this.recommendationRepo
      .createQueryBuilder('rec')
      .leftJoinAndSelect('rec.applicant', 'applicant')
      .leftJoinAndSelect('rec.recommender', 'recommender')
      .where('rec.deleted_at IS NULL');

    if (status) qb.andWhere('rec.status = :status', { status });
    if (recommendationType) {
      qb.andWhere('rec.recommendation_type = :recommendationType', {
        recommendationType,
      });
    }
    if (applicationId) {
      qb.andWhere('rec.application_id = :applicationId', { applicationId });
    }
    if (applicantId) {
      qb.andWhere('rec.applicant_id = :applicantId', { applicantId });
    }
    if (recommenderId) {
      qb.andWhere('rec.recommender_id = :recommenderId', { recommenderId });
    }

    const [data, total] = await qb
      .orderBy('rec.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findOneAdmin(id: number): Promise<Recommendation> {
    return this.findOneOrFail(id, true);
  }

  // ─────────────────────────────────────────────────────────────
  // UPDATE NOTE / VISIBILITY (Admin — PENDING only)
  // ─────────────────────────────────────────────────────────────

  async update(
    id: number,
    recommenderId: number,
    dto: UpdateRecommendationDto,
  ): Promise<Recommendation> {
    const recommendation = await this.findOneOrFail(id);

    if (recommendation.recommenderId !== recommenderId) {
      throw new ForbiddenException(
        'You can only edit recommendations you have written.',
      );
    }

    if (recommendation.status !== RecommendationStatus.PENDING) {
      throw new ForbiddenException(
        'Only PENDING recommendations can be edited.',
      );
    }

    if (dto.recommendationType !== undefined) {
      recommendation.recommendationType = dto.recommendationType;
    }
    if (dto.note !== undefined) recommendation.note = dto.note;
    if (dto.visibleToStudent !== undefined) {
      recommendation.visibleToStudent = dto.visibleToStudent;
    }
    if (dto.adminNotes !== undefined)
      recommendation.adminNotes = dto.adminNotes;

    return this.recommendationRepo.save(recommendation);
  }

  // ─────────────────────────────────────────────────────────────
  // UPDATE STATUS (Admin)
  // ─────────────────────────────────────────────────────────────

  async updateStatus(
    id: number,
    dto: UpdateRecommendationStatusDto,
    adminId: number,
  ): Promise<Recommendation> {
    const recommendation = await this.findOneOrFail(id);

    if (dto.status === RecommendationStatus.REJECTED && !dto.rejectionReason) {
      throw new BadRequestException(
        'A rejection reason is required when rejecting a recommendation.',
      );
    }

    if (recommendation.status === RecommendationStatus.ACCEPTED) {
      throw new ConflictException(
        'This recommendation has already been accepted.',
      );
    }

    recommendation.status = dto.status;

    if (dto.status === RecommendationStatus.SUBMITTED) {
      recommendation.submittedAt = new Date();
    }
    if (dto.status === RecommendationStatus.ACCEPTED) {
      recommendation.acceptedAt = new Date();
    }
    if (dto.status === RecommendationStatus.REJECTED) {
      recommendation.rejectionReason = dto.rejectionReason!;
      recommendation.rejectedAt = new Date();
    }

    return this.recommendationRepo.save(recommendation);
  }

  // ─────────────────────────────────────────────────────────────
  // SOFT DELETE (Admin)
  // ─────────────────────────────────────────────────────────────

  async remove(id: number): Promise<{ message: string }> {
    await this.findOneOrFail(id);
    await this.recommendationRepo.softDelete(id);
    return { message: `Recommendation #${id} deleted successfully.` };
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ─────────────────────────────────────────────────────────────

  private async findOneOrFail(
    id: number,
    withRelations = false,
  ): Promise<Recommendation> {
    const qb = this.recommendationRepo
      .createQueryBuilder('rec')
      .where('rec.id = :id', { id })
      .andWhere('rec.deleted_at IS NULL');

    if (withRelations) {
      qb.leftJoinAndSelect('rec.applicant', 'applicant').leftJoinAndSelect(
        'rec.recommender',
        'recommender',
      );
    }

    const recommendation = await qb.getOne();

    if (!recommendation) {
      throw new NotFoundException(`Recommendation with id ${id} not found.`);
    }

    return recommendation;
  }
}

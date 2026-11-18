import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Application, ApplicationStatus } from './entities/applications.entity';
import {
  UserApplication,
  UserApplicationRole,
} from './entities/user-application.entity';
import { CreateApplicationDto } from './dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { UpdateApplicationStatusDto } from './dto/update-status.dto';
import { QueryApplicationDto } from './dto/query-application.dto';
import { SubmitApplicationDto } from './dto/submit-application.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { Scholarship } from '../scholarship/entities/scholarship.entity';
import { ScholarshipStatus } from '../scholarship/entities/enums/scholarship.enums';
import { Program } from '../programs/entities/program.entity';
import { Document } from '../documents/entities/document.entity';

import { paginate } from '../common/utils/paginate.util';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
/**
 * Review workflow an admin may move an application through. Terminal states
 * (accepted, rejected, withdrawn) are final, and drafts belong to the student
 * until they submit.
 */
const ADMIN_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  [ApplicationStatus.DRAFT]: [],
  [ApplicationStatus.SUBMITTED]: [
    ApplicationStatus.UNDER_REVIEW,
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.UNDER_REVIEW]: [
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEW_SCHEDULED,
    ApplicationStatus.ACCEPTED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.SHORTLISTED]: [
    ApplicationStatus.INTERVIEW_SCHEDULED,
    ApplicationStatus.ACCEPTED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.INTERVIEW_SCHEDULED]: [
    ApplicationStatus.ACCEPTED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.ACCEPTED]: [],
  [ApplicationStatus.REJECTED]: [],
  [ApplicationStatus.WITHDRAWN]: [],
};

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,

    @InjectRepository(UserApplication)
    private readonly userApplicationRepo: Repository<UserApplication>,

    @InjectRepository(Scholarship)
    private readonly scholarshipRepo: Repository<Scholarship>,

    @InjectRepository(Program)
    private readonly programRepo: Repository<Program>,

    @InjectRepository(Document)
    private readonly documentRepo: Repository<Document>,

    private readonly notificationsService: NotificationsService,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // CREATE
  // ─────────────────────────────────────────────────────────────

  async create(
    userId: number,
    dto: CreateApplicationDto,
  ): Promise<Application> {
    await this.assertCanApplyTo(dto.scholarshipId, dto.programId);

    const existing = await this.applicationRepo.findOne({
      where: {
        userId,
        scholarshipId: dto.scholarshipId ?? IsNull(),
        programId: dto.programId,
      },
    });

    if (existing) {
      throw new ConflictException(
        dto.scholarshipId
          ? 'You have already applied to this program with this scholarship.'
          : 'You have already applied to this program.',
      );
    }

    const documents = await this.resolveDocuments(userId, dto.documentIds);

    const application = this.applicationRepo.create({
      userId,
      scholarshipId: dto.scholarshipId ?? null,
      programId: dto.programId,
      personalStatement: dto.personalStatement ?? null,
      currentGpa: dto.currentGpa ?? null,
      intendedMajor: dto.intendedMajor ?? null,
      documents,
      references: dto.references ?? null,
      additionalAnswers: dto.additionalAnswers ?? null,
      status: ApplicationStatus.DRAFT,
    });

    const saved = await this.applicationRepo.save(application);

    const pivot = this.userApplicationRepo.create({
      userId,
      applicationId: saved.id,
      role: UserApplicationRole.STUDENT,
    });
    await this.userApplicationRepo.save(pivot);

    await this.recalculateCompletion(saved.id);

    return this.findOneOrFail(saved.id);
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Student)
  // ─────────────────────────────────────────────────────────────

  async findMyApplications(
    userId: number,
    query: QueryApplicationDto,
  ): Promise<PaginatedResult<Application>> {
    const { status, scholarshipId, programId, page = 1, limit = 10 } = query;

    const qb = this.applicationRepo
      .createQueryBuilder('application')
      .leftJoinAndSelect('application.scholarship', 'scholarship')
      .leftJoinAndSelect('application.program', 'program')
      .where('application.userId = :userId', { userId })
      .andWhere('application.deleted_at IS NULL');

    if (status) qb.andWhere('application.status = :status', { status });
    if (scholarshipId)
      qb.andWhere('application.scholarshipId = :scholarshipId', {
        scholarshipId,
      });
    if (programId)
      qb.andWhere('application.programId = :programId', { programId });

    const [data, total] = await qb
      .orderBy('application.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findOne(id: number, userId: number): Promise<Application> {
    const application = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);
    return application;
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Admin)
  // ─────────────────────────────────────────────────────────────

  async findAll(
    query: QueryApplicationDto,
  ): Promise<PaginatedResult<Application>> {
    const {
      status,
      scholarshipId,
      programId,
      userId,
      page = 1,
      limit = 10,
    } = query;

    const qb = this.applicationRepo
      .createQueryBuilder('application')
      .leftJoinAndSelect('application.user', 'user')
      .leftJoinAndSelect('application.scholarship', 'scholarship')
      .leftJoinAndSelect('application.program', 'program')
      .leftJoinAndSelect('application.userApplications', 'userApplications')
      .where('application.deletedAt IS NULL');

    if (status) qb.andWhere('application.status = :status', { status });
    if (scholarshipId)
      qb.andWhere('application.scholarshipId = :scholarshipId', {
        scholarshipId,
      });
    if (programId)
      qb.andWhere('application.programId = :programId', { programId });
    if (userId) qb.andWhere('application.userId = :userId', { userId });

    const [data, total] = await qb
      .orderBy('application.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findOneAdmin(id: number): Promise<Application> {
    return this.findOneOrFail(id, true);
  }

  // ─────────────────────────────────────────────────────────────
  // UPDATE (Student — DRAFT only)
  // ─────────────────────────────────────────────────────────────

  async update(
    id: number,
    userId: number,
    dto: UpdateApplicationDto,
  ): Promise<Application> {
    const application = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);

    if (application.status !== ApplicationStatus.DRAFT) {
      throw new ForbiddenException('Only DRAFT applications can be edited.');
    }

    const { documentIds, ...fields } = dto;
    if (documentIds !== undefined) {
      application.documents = await this.resolveDocuments(userId, documentIds);
    }

    Object.assign(application, fields);
    const saved = await this.applicationRepo.save(application);
    await this.recalculateCompletion(saved.id);

    return this.findOneOrFail(saved.id);
  }

  // ─────────────────────────────────────────────────────────────
  // SUBMIT (Student)
  // ─────────────────────────────────────────────────────────────

  async submit(
    id: number,
    userId: number,
    dto: SubmitApplicationDto,
  ): Promise<Application> {
    const application = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);

    if (application.status !== ApplicationStatus.DRAFT) {
      throw new ConflictException('Only DRAFT applications can be submitted.');
    }

    if (dto.personalStatement) {
      application.personalStatement = dto.personalStatement;
    }
    if (dto.additionalAnswers) {
      application.additionalAnswers = dto.additionalAnswers;
    }

    await this.applicationRepo.save(application);
    await this.recalculateCompletion(id);

    const refreshed = await this.findOneOrFail(id);

    if (!refreshed.isComplete) {
      throw new BadRequestException(
        `Application is only ${refreshed.completionPercentage}% complete. Please fill all required fields before submitting.`,
      );
    }

    refreshed.status = ApplicationStatus.SUBMITTED;
    refreshed.submittedAt = new Date();

    return this.applicationRepo.save(refreshed);
  }

  // ─────────────────────────────────────────────────────────────
  // WITHDRAW (Student)
  // ─────────────────────────────────────────────────────────────

  async withdraw(id: number, userId: number): Promise<Application> {
    const application = await this.findOneOrFail(id);
    await this.verifyOwnership(userId, id);

    const withdrawableStatuses: ApplicationStatus[] = [
      ApplicationStatus.DRAFT,
      ApplicationStatus.SUBMITTED,
      ApplicationStatus.UNDER_REVIEW,
    ];

    if (!withdrawableStatuses.includes(application.status)) {
      throw new ConflictException(
        `Cannot withdraw an application with status "${application.status}".`,
      );
    }

    application.status = ApplicationStatus.WITHDRAWN;
    return this.applicationRepo.save(application);
  }

  // ─────────────────────────────────────────────────────────────
  // UPDATE STATUS (Admin) — notification fires AFTER save
  // ─────────────────────────────────────────────────────────────

  async updateStatus(
    id: number,
    dto: UpdateApplicationStatusDto,
    adminId: number,
  ): Promise<Application> {
    const application = await this.findOneOrFail(id);

    if (!ADMIN_TRANSITIONS[application.status]?.includes(dto.status)) {
      throw new BadRequestException(
        `An application that is "${application.status}" cannot be moved to "${dto.status}".`,
      );
    }

    if (dto.status === ApplicationStatus.REJECTED && !dto.rejectionReason) {
      throw new BadRequestException(
        'A rejection reason is required when rejecting an application.',
      );
    }

    application.status = dto.status;
    application.reviewedAt = new Date();

    if (dto.reviewerNotes) application.reviewerNotes = dto.reviewerNotes;

    if (dto.status === ApplicationStatus.REJECTED) {
      application.rejectionReason = dto.rejectionReason!;
      application.decisionAt = new Date();
    }

    if (dto.status === ApplicationStatus.ACCEPTED) {
      application.decisionAt = new Date();
    }

    // Always save before notifying
    const saved = await this.applicationRepo.save(application);

    await this.notificationsService.notifyApplicationStatusChanged(
      saved.userId,
      saved.id,
      dto.status,
    );

    return saved;
  }

  // ─────────────────────────────────────────────────────────────
  // SOFT DELETE (Admin)
  // ─────────────────────────────────────────────────────────────

  async remove(id: number): Promise<{ message: string }> {
    await this.findOneOrFail(id);
    await this.applicationRepo.softDelete(id);
    return { message: `Application #${id} deleted successfully.` };
  }

  // ─────────────────────────────────────────────────────────────
  // PIVOT TABLE
  // ─────────────────────────────────────────────────────────────

  async getUserApplicationPivots(
    applicationId: number,
  ): Promise<UserApplication[]> {
    await this.findOneOrFail(applicationId);
    return this.userApplicationRepo.find({
      where: { applicationId },
      relations: ['user'],
    });
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ─────────────────────────────────────────────────────────────

  private async findOneOrFail(
    id: number,
    withRelations = false,
  ): Promise<Application> {
    const qb = this.applicationRepo
      .createQueryBuilder('app')
      .where('app.id = :id', { id })
      .andWhere('app.deleted_at IS NULL');

    if (withRelations) {
      qb.leftJoinAndSelect('app.user', 'user')
        .leftJoinAndSelect('app.scholarship', 'scholarship')
        .leftJoinAndSelect('app.program', 'program')
        .leftJoinAndSelect('app.userApplications', 'userApplications');
    }

    const application = await qb.getOne();

    if (!application) {
      throw new NotFoundException(`Application with id ${id} not found.`);
    }

    return application;
  }

  /** The target must exist, be live, and the program must be eligible for the scholarship. */
  private async assertCanApplyTo(
    scholarshipId: number | undefined,
    programId: number,
  ): Promise<void> {
    const scholarship = scholarshipId
      ? await this.scholarshipRepo.findOne({
          where: { id: scholarshipId },
          relations: ['programs'],
        })
      : null;

    if (scholarshipId) {
      if (!scholarship || !scholarship.isPublished) {
        throw new NotFoundException('Scholarship not found.');
      }

      const deadlinePassed =
        !!scholarship.deadline &&
        new Date(scholarship.deadline).getTime() + 24 * 60 * 60 * 1000 <
          Date.now();

      if (scholarship.status === ScholarshipStatus.CLOSED || deadlinePassed) {
        throw new BadRequestException(
          'Applications for this scholarship are closed.',
        );
      }
    }

    const program = await this.programRepo.findOne({
      where: { id: programId },
      relations: ['school'],
    });

    if (!program || !program.isActive || !program.school?.isActive) {
      throw new NotFoundException('Program not found.');
    }

    if (
      program.applicationDeadline &&
      new Date(program.applicationDeadline).getTime() < Date.now()
    ) {
      throw new BadRequestException(
        'The application deadline for this program has passed.',
      );
    }

    // A scholarship tied to specific programs only accepts those programs.
    if (
      scholarship?.programs?.length &&
      !scholarship.programs.some((p) => Number(p.id) === Number(programId))
    ) {
      throw new BadRequestException(
        'This program is not eligible for the selected scholarship.',
      );
    }
  }

  /** Attached documents must be the caller's own; stored as references, never URLs. */
  private async resolveDocuments(
    userId: number,
    documentIds?: number[],
  ): Promise<Application['documents']> {
    if (!documentIds?.length) return null;

    const ids = [...new Set(documentIds)];
    const docs = await this.documentRepo.find({
      where: { id: In(ids), userId },
    });
    if (docs.length !== ids.length) {
      throw new BadRequestException(
        'One or more attached documents were not found in your account.',
      );
    }

    return docs.map((d) => ({
      documentId: Number(d.id),
      name: d.originalName,
      type: d.documentType,
    }));
  }

  private async verifyOwnership(
    userId: number,
    applicationId: number,
  ): Promise<void> {
    const pivot = await this.userApplicationRepo.findOne({
      where: { userId, applicationId },
    });

    if (!pivot) {
      throw new ForbiddenException(
        'You do not have access to this application.',
      );
    }
  }

  private async recalculateCompletion(id: number): Promise<void> {
    const app = await this.applicationRepo.findOne({ where: { id } });
    if (!app) return;

    const checks = [
      !!app.personalStatement,
      app.currentGpa !== null,
      !!app.intendedMajor,
      Array.isArray(app.documents) && app.documents.length > 0,
      Array.isArray(app.references) && app.references.length > 0,
    ];

    const filled = checks.filter(Boolean).length;
    const percentage = Math.round((filled / checks.length) * 100);

    await this.applicationRepo.update(id, {
      completionPercentage: percentage,
      isComplete: percentage === 100,
    });
  }
}

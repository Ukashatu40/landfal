import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Program } from './entities/program.entity';
import { School } from '../schools/entities/school.entity';
import { DegreeType } from '../scholarship/entities/degree-type.entity';
import { CreateProgramDto } from './dto/create-program.dto';
import { UpdateProgramDto } from './dto/update-program.dto';
import { FilterProgramDto } from './dto/filter-program.dto';
import { Application } from '../applications/entities/applications.entity';

@Injectable()
export class ProgramsService {
  constructor(
    @InjectRepository(Program)
    private readonly programRepository: Repository<Program>,

    @InjectRepository(School)
    private readonly schoolRepository: Repository<School>,

    @InjectRepository(DegreeType)
    private readonly degreeTypeRepository: Repository<DegreeType>,

    @InjectRepository(Application)
    private readonly applicationRepository: Repository<Application>,
  ) {}

  // Private Helpers

  private async resolveSchool(schoolId: number): Promise<School> {
    const school = await this.schoolRepository.findOne({
      where: { id: schoolId },
    });
    if (!school) throw new BadRequestException('School was not found.');
    return school;
  }

  private async resolveDegreeType(degreeTypeId: number): Promise<DegreeType> {
    const degreeType = await this.degreeTypeRepository.findOne({
      where: { id: degreeTypeId },
    });
    if (!degreeType)
      throw new BadRequestException('Degree type was not found.');
    return degreeType;
  }

  private async findOneOrFail(id: number): Promise<Program> {
    const program = await this.programRepository.findOne({
      where: { id },
      relations: ['school', 'degreeType'],
    });
    if (!program) throw new NotFoundException('Program not found.');
    return program;
  }

  // Admin Operations

  async create(schoolId: number, dto: CreateProgramDto): Promise<Program> {
    const school = await this.resolveSchool(schoolId);
    const degreeType = await this.resolveDegreeType(dto.degreeTypeId);

    const program = this.programRepository.create({
      ...dto,
      school,
      degreeType,
    });

    return this.programRepository.save(program);
  }

  async findOne(id: number): Promise<Program> {
    return this.findOneOrFail(id);
  }

  /**
   * Browse/search programs. With `publicOnly` only active programs of active
   * schools are returned; admins see everything and may filter by `isActive`.
   */
  /** Countries with at least one open program, busiest first (public homepage chart). */
  async findDestinations(): Promise<
    { id: number; name: string; code: string; programCount: number }[]
  > {
    const rows = await this.programRepository
      .createQueryBuilder('program')
      .innerJoin('program.school', 'school')
      .innerJoin('school.country', 'country')
      .where('school.deletedAt IS NULL')
      .andWhere('program.isActive = true')
      .andWhere('school.isActive = true')
      .select('country.id', 'id')
      .addSelect('country.name', 'name')
      .addSelect('country.code', 'code')
      .addSelect('COUNT(program.id)', 'programCount')
      .groupBy('country.id')
      .addGroupBy('country.name')
      .addGroupBy('country.code')
      .orderBy('programCount', 'DESC')
      .addOrderBy('country.name', 'ASC')
      .getRawMany<{
        id: string;
        name: string;
        code: string;
        programCount: string;
      }>();
    return rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      code: r.code,
      programCount: Number(r.programCount),
    }));
  }

  async findAll(query: FilterProgramDto, publicOnly = false) {
    const {
      search,
      schoolId,
      countryId,
      degreeTypeId,
      intake,
      currency,
      maxTuition,
      page = 1,
      limit = 10,
    } = query;

    const qb = this.programRepository
      .createQueryBuilder('program')
      .leftJoinAndSelect('program.school', 'school')
      .leftJoinAndSelect('school.country', 'country')
      .leftJoinAndSelect('program.degreeType', 'degreeType')
      .where('school.deletedAt IS NULL');

    if (publicOnly) {
      qb.andWhere('program.isActive = true').andWhere('school.isActive = true');
    } else if (query.isActive !== undefined) {
      qb.andWhere('program.isActive = :isActive', { isActive: query.isActive });
    }

    if (search) {
      qb.andWhere('program.courseName LIKE :search', {
        search: `%${search}%`,
      });
    }
    if (schoolId) qb.andWhere('school.id = :schoolId', { schoolId });
    if (countryId) qb.andWhere('country.id = :countryId', { countryId });
    if (degreeTypeId) {
      qb.andWhere('degreeType.id = :degreeTypeId', { degreeTypeId });
    }
    if (currency) qb.andWhere('program.currency = :currency', { currency });
    if (maxTuition !== undefined) {
      qb.andWhere('program.tuitionFee <= :maxTuition', { maxTuition });
    }
    if (intake) {
      qb.andWhere('JSON_CONTAINS(program.intakePeriods, :intake)', {
        intake: JSON.stringify(intake),
      });
    }

    const [data, total] = await qb
      .orderBy('program.courseName', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Public detail lookup: hidden unless the program and its school are active. */
  async findPublic(id: number): Promise<Program> {
    const program = await this.findOneOrFail(id);
    if (!program.isActive || !program.school?.isActive) {
      throw new NotFoundException('Program not found.');
    }
    return program;
  }

  async update(id: number, dto: UpdateProgramDto): Promise<Program> {
    const program = await this.findOneOrFail(id);

    if (dto.degreeTypeId) {
      program.degreeType = await this.resolveDegreeType(dto.degreeTypeId);
    }

    Object.assign(program, dto);

    return this.programRepository.save(program);
  }

  async remove(id: number): Promise<void> {
    const program = await this.findOneOrFail(id);

    // Programs referenced by applications carry history; deactivate instead.
    const applicationCount = await this.applicationRepository.count({
      where: { programId: id },
      withDeleted: true,
    });
    if (applicationCount > 0) {
      throw new ConflictException(
        'This program has applications and cannot be deleted. Deactivate it instead.',
      );
    }

    await this.programRepository.remove(program);
  }

  // Activate / Deactivate

  async setActiveStatus(id: number, isActive: boolean): Promise<Program> {
    const program = await this.findOneOrFail(id);
    program.isActive = isActive;
    return this.programRepository.save(program);
  }
}

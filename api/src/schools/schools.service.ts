import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { School } from './entities/school.entity';
import { Country } from '../scholarship/entities/country.entity';
import { Program } from '../programs/entities/program.entity';
import { CreateSchoolDto } from './dto/create-school.dto';
import { UpdateSchoolDto } from './dto/update-school.dto';
import { FilterSchoolDto } from './dto/filter-school.dto';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
import { generateSlug } from '../common/utils/slug.util';

@Injectable()
export class SchoolsService {
  constructor(
    @InjectRepository(School)
    private readonly schoolRepository: Repository<School>,

    @InjectRepository(Country)
    private readonly countryRepository: Repository<Country>,

    @InjectRepository(Program)
    private readonly programRepository: Repository<Program>,

    private readonly cloudinaryService: CloudinaryService,
  ) {}

  // Private Helpers

  private async resolveCountry(countryId: number): Promise<Country> {
    const country = await this.countryRepository.findOne({
      where: { id: countryId },
    });
    if (!country) throw new BadRequestException('Country was not found.');
    return country;
  }

  private async findOneOrFail(id: number): Promise<School> {
    const school = await this.schoolRepository.findOne({
      where: { id },
      relations: ['country'],
    });
    if (!school) throw new NotFoundException(`School not found.`);
    return school;
  }

  /** Produces a slug no other school (including soft-deleted ones) is using. */
  private async uniqueSlug(name: string, excludeId?: number): Promise<string> {
    const base = generateSlug(name) || 'school';
    let candidate = base;
    for (let n = 2; ; n++) {
      const clash = await this.schoolRepository.findOne({
        where: { slug: candidate },
        withDeleted: true,
        select: ['id'],
      });
      if (!clash || (excludeId && Number(clash.id) === Number(excludeId))) {
        return candidate;
      }
      candidate = `${base}-${n}`;
    }
  }

  // Admin Operations

  async create(dto: CreateSchoolDto): Promise<School> {
    const country = await this.resolveCountry(dto.countryId);

    // Add check for existing school
    const existingSchool = await this.schoolRepository.findOne({
      where: { name: dto.name, country: { id: dto.countryId } },
    });
    if (existingSchool) {
      throw new ConflictException(
        'A school with this name already exists in the selected country.',
      );
    }

    const school = this.schoolRepository.create({
      ...dto,
      country,
      slug: await this.uniqueSlug(dto.name),
    });

    return this.schoolRepository.save(school);
  }

  /**
   * Lists schools. The public site passes `publicOnly` so inactive schools
   * never leak; admins can filter by `isActive` freely.
   */
  async findAll(
    query: FilterSchoolDto,
    publicOnly = false,
  ): Promise<PaginatedResult<School>> {
    const {
      search,
      countryId,
      partnerStatus,
      city,
      page = 1,
      limit = 10,
    } = query;
    const isActive = publicOnly ? true : query.isActive;

    const qb = this.schoolRepository
      .createQueryBuilder('school')
      .leftJoinAndSelect('school.country', 'country')
      .orderBy('school.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (search) {
      qb.andWhere('school.name LIKE :search', { search: `%${search}%` });
    }

    if (countryId) {
      qb.andWhere('country.id = :countryId', { countryId });
    }

    if (partnerStatus) {
      qb.andWhere('school.partnerStatus = :partnerStatus', { partnerStatus });
    }

    if (isActive !== undefined) {
      qb.andWhere('school.isActive = :isActive', { isActive });
    }

    if (city) {
      qb.andWhere('school.city LIKE :city', { city: `%${city}%` });
    }

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number): Promise<School> {
    return this.findOneOrFail(id);
  }

  /** Public detail lookup by numeric id or slug; inactive schools are hidden. */
  async findPublic(idOrSlug: string): Promise<School> {
    const school = await this.schoolRepository.findOne({
      where: /^\d+$/.test(idOrSlug)
        ? { id: Number(idOrSlug), isActive: true }
        : { slug: idOrSlug, isActive: true },
      relations: ['country'],
    });
    if (!school) throw new NotFoundException('School not found.');
    return school;
  }

  async update(id: number, dto: UpdateSchoolDto): Promise<School> {
    const school = await this.findOneOrFail(id);

    if (dto.name && dto.name !== school.name && !school.slug) {
      school.slug = await this.uniqueSlug(dto.name, school.id);
    }

    if (dto.countryId) {
      school.country = await this.resolveCountry(dto.countryId);
    }

    Object.assign(school, dto);

    return this.schoolRepository.save(school);
  }

  async findAllForDropdown(
    search?: string,
  ): Promise<Pick<School, 'id' | 'name'>[]> {
    const qb = this.schoolRepository
      .createQueryBuilder('school')
      .select(['school.id', 'school.name'])
      .where('school.isActive = :isActive', { isActive: true })
      .orderBy('school.name', 'ASC')
      .take(20);

    if (search) {
      qb.andWhere('school.name LIKE :search', { search: `%${search}%` });
    }

    return qb.getMany();
  }

  async remove(id: number): Promise<void> {
    const school = await this.findOneOrFail(id);
    await this.schoolRepository.softDelete(school.id);
  }

  // Activate / Deactivate

  async setActiveStatus(id: number, isActive: boolean): Promise<School> {
    const school = await this.findOneOrFail(id);
    school.isActive = isActive;
    return this.schoolRepository.save(school);
  }

  // Dependent Dropdown

  async getPrograms(schoolId: number): Promise<Program[]> {
    const school = await this.findOneOrFail(schoolId);
    if (!school.isActive) throw new NotFoundException('School not found.');

    return this.programRepository.find({
      where: { school: { id: schoolId }, isActive: true },
      relations: ['degreeType'],
      order: { courseName: 'ASC' },
    });
  }

  // Upload logo

  async uploadLogo(id: number, file: Express.Multer.File): Promise<School> {
    const school = await this.findOneOrFail(id);

    // Delete old logo from Cloudinary if it exists
    if (school.logoPublicId) {
      await this.cloudinaryService.deleteImage(school.logoPublicId);
    }

    const { url, publicId } = await this.cloudinaryService.uploadImage(
      file,
      'landfall/schools',
    );

    school.logoUrl = url;
    school.logoPublicId = publicId;

    return this.schoolRepository.save(school);
  }

  // Remove logo

  async removeLogo(id: number): Promise<School> {
    const school = await this.findOneOrFail(id);

    if (!school.logoPublicId) {
      throw new BadRequestException('School does not have a logo to remove.');
    }

    await this.cloudinaryService.deleteImage(school.logoPublicId);

    school.logoUrl = null;
    school.logoPublicId = null;

    return this.schoolRepository.save(school);
  }
}

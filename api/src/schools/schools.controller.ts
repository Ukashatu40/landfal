import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  ParseFilePipe,
  FileTypeValidator,
  MaxFileSizeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { SchoolsService } from './schools.service';
import { CreateSchoolDto } from './dto/create-school.dto';
import { UpdateSchoolDto } from './dto/update-school.dto';
import { FilterSchoolDto } from './dto/filter-school.dto';

const ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.SUPER_ADMIN,
  UserRole.CONTENT_ADMIN,
];

@ApiTags('Schools')
@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  // Admin Endpoints

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'List all schools including inactive (admin)' })
  findAllAdmin(@Query() query: FilterSchoolDto) {
    return this.schoolsService.findAll(query);
  }

  // Must be declared before `admin/:id`, otherwise "list" is parsed as an ID.
  @Get('admin/list')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get schools list for dropdown (admin)' })
  findAllForDropdown(@Query('search') search?: string) {
    return this.schoolsService.findAllForDropdown(search);
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get any school by ID (admin)' })
  findOneAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.schoolsService.findOne(id);
  }

  @Post('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a school (admin)' })
  create(@Body() dto: CreateSchoolDto) {
    return this.schoolsService.create(dto);
  }

  @Patch('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update a school (admin)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSchoolDto) {
    return this.schoolsService.update(id, dto);
  }

  @Delete('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete a school (admin)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.schoolsService.remove(id);
  }

  @Patch('admin/:id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Activate a school (admin)' })
  activate(@Param('id', ParseIntPipe) id: number) {
    return this.schoolsService.setActiveStatus(id, true);
  }

  @Patch('admin/:id/deactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Deactivate a school (admin)' })
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.schoolsService.setActiveStatus(id, false);
  }

  @Post('admin/:id/logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Upload a school logo (admin)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  uploadLogo(
    @Param('id', ParseIntPipe) id: number,

    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
          new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp|svg)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.schoolsService.uploadLogo(id, file);
  }

  @Delete('admin/:id/logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Remove a school logo (admin)' })
  removeLogo(@Param('id', ParseIntPipe) id: number) {
    return this.schoolsService.removeLogo(id);
  }

  // Public Endpoints (declared after the admin routes so `admin/...` is never
  // swallowed by the `:idOrSlug` matcher)

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get all active schools (public)' })
  findAll(@Query() query: FilterSchoolDto) {
    return this.schoolsService.findAll(query, true);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get an active school by ID or slug (public)' })
  findOne(@Param('idOrSlug') idOrSlug: string) {
    return this.schoolsService.findPublic(idOrSlug);
  }

  @Public()
  @Get(':id/programs')
  @ApiOperation({
    summary: 'Get active programs for a school (dependent dropdown)',
  })
  getPrograms(@Param('id', ParseIntPipe) id: number) {
    return this.schoolsService.getPrograms(id);
  }
}

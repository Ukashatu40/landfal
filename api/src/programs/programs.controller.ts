import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProgramsService } from './programs.service';
import { CreateProgramDto } from './dto/create-program.dto';
import { UpdateProgramDto } from './dto/update-program.dto';
import { FilterProgramDto } from './dto/filter-program.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { UserRole } from '../common/enums/user-role.enum';

const ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.SUPER_ADMIN,
  UserRole.CONTENT_ADMIN,
];

@ApiTags('Programs')
@Controller('programs')
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  // Admin endpoints — declared first so `admin/...` never matches `:id`.

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'List all programs including inactive (admin)' })
  findAllAdmin(@Query() query: FilterProgramDto) {
    return this.programsService.findAll(query);
  }

  @Post('admin/schools/:schoolId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a program under a school (admin)' })
  create(
    @Param('schoolId', ParseIntPipe) schoolId: number,
    @Body() dto: CreateProgramDto,
  ) {
    return this.programsService.create(schoolId, dto);
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get a program by ID (admin)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.programsService.findOne(id);
  }

  @Patch('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update a program (admin)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProgramDto) {
    return this.programsService.update(id, dto);
  }

  @Delete('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete a program (admin)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.programsService.remove(id);
  }

  @Patch('admin/:id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Activate a program (admin)' })
  activate(@Param('id', ParseIntPipe) id: number) {
    return this.programsService.setActiveStatus(id, true);
  }

  @Patch('admin/:id/deactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Deactivate a program (admin)' })
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.programsService.setActiveStatus(id, false);
  }

  // Public endpoints

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Browse and search active programs (public)',
    description:
      'Filter by school, country, degree type, intake, currency and maximum tuition.',
  })
  findAll(@Query() query: FilterProgramDto) {
    return this.programsService.findAll(query, true);
  }

  @Public()
  @Get('destinations')
  @ApiOperation({
    summary: 'Countries with open programs and how many each has (public)',
  })
  findDestinations() {
    return this.programsService.findDestinations();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get an active program by ID (public)' })
  findOnePublic(@Param('id', ParseIntPipe) id: number) {
    return this.programsService.findPublic(id);
  }
}

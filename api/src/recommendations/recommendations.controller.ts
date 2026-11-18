import type { AuthenticatedRequest } from 'src/common/interfaces/authenticated-request.interface';
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseIntPipe,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  SerializeOptions,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RecommendationsService } from './recommendations.service';
import { CreateRecommendationDto } from '../recommendations/dto/create-recommendation.dto';
import { UpdateRecommendationDto } from '../recommendations/dto/update-recommendation.dto';
import { UpdateRecommendationStatusDto } from '../recommendations/dto/update-recommendation-status.dto';
import { QueryRecommendationDto } from '../recommendations/dto/query-recommendation.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@ApiTags('Recommendations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('recommendations')
export class RecommendationsController {
  constructor(
    private readonly recommendationsService: RecommendationsService,
  ) {}

  @Get('my')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary: 'Get my recommendations',
    description:
      'Returns all recommendations visible to the authenticated student. Hidden recommendations are excluded.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of student recommendations.',
  })
  findMyRecommendations(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryRecommendationDto,
  ) {
    return this.recommendationsService.findMyRecommendations(
      req.user.id,
      query,
    );
  }

  @Get('my/:id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary: 'Get a single recommendation (student)',
    description:
      'Returns one recommendation. Returns 403 if the recommendation is hidden or does not belong to the student.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Recommendation ID' })
  @ApiResponse({ status: 200, description: 'Recommendation details.' })
  @ApiResponse({
    status: 403,
    description: 'Recommendation is hidden or not yours.',
  })
  @ApiResponse({ status: 404, description: 'Recommendation not found.' })
  findMyRecommendation(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.recommendationsService.findMyRecommendation(id, req.user.id);
  }

  @Post('admin')
  @SerializeOptions({ groups: ['admin'] })
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.APPLICATION_MANAGER)
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: '[Admin] Create a recommendation',
    description:
      'Creates a recommendation for a student. Can be linked to a specific application. Duplicate recommendations from the same admin for the same applicant + application are rejected.',
  })
  @ApiResponse({
    status: 201,
    description: 'Recommendation created successfully.',
  })
  @ApiResponse({ status: 409, description: 'Duplicate recommendation.' })
  create(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateRecommendationDto,
  ) {
    return this.recommendationsService.create(req.user.id, dto);
  }

  @Get('admin')
  @SerializeOptions({ groups: ['admin'] })
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.APPLICATION_MANAGER)
  @ApiOperation({
    summary: '[Admin] Get all recommendations',
    description:
      'Returns paginated list of all recommendations. Supports filtering by status, type, applicationId, applicantId, recommenderId.',
  })
  @ApiResponse({ status: 200, description: 'Paginated recommendations list.' })
  findAll(@Query() query: QueryRecommendationDto) {
    return this.recommendationsService.findAll(query);
  }

  @Get('admin/:id')
  @SerializeOptions({ groups: ['admin'] })
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.APPLICATION_MANAGER)
  @ApiOperation({
    summary: '[Admin] Get a single recommendation with full relations',
    description:
      'Returns full recommendation details including applicant and recommender.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Recommendation ID' })
  @ApiResponse({ status: 200, description: 'Full recommendation details.' })
  @ApiResponse({ status: 404, description: 'Recommendation not found.' })
  findOneAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.recommendationsService.findOneAdmin(id);
  }

  @Patch('admin/:id')
  @SerializeOptions({ groups: ['admin'] })
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.APPLICATION_MANAGER)
  @ApiOperation({
    summary: '[Admin] Update recommendation note or visibility',
    description:
      'Updates the note, type, visibility, or admin notes of a recommendation. Only PENDING recommendations can be edited. Only the original recommender can edit their own recommendation.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Recommendation ID' })
  @ApiResponse({ status: 200, description: 'Recommendation updated.' })
  @ApiResponse({
    status: 403,
    description: 'Not your recommendation or not in PENDING status.',
  })
  @ApiResponse({ status: 404, description: 'Recommendation not found.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateRecommendationDto,
  ) {
    return this.recommendationsService.update(id, req.user.id, dto);
  }

  @Patch('admin/:id/status')
  @SerializeOptions({ groups: ['admin'] })
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.APPLICATION_MANAGER)
  @ApiOperation({
    summary: '[Admin] Update recommendation status',
    description:
      'Moves a recommendation through PENDING → SUBMITTED → ACCEPTED or REJECTED. Rejection requires a rejectionReason.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Recommendation ID' })
  @ApiResponse({ status: 200, description: 'Status updated.' })
  @ApiResponse({
    status: 400,
    description: 'Missing rejectionReason on REJECTED status.',
  })
  @ApiResponse({ status: 409, description: 'Recommendation already accepted.' })
  @ApiResponse({ status: 404, description: 'Recommendation not found.' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRecommendationStatusDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.recommendationsService.updateStatus(id, dto, req.user.id);
  }

  @Delete('admin/:id')
  @SerializeOptions({ groups: ['admin'] })
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '[Admin] Soft-delete a recommendation',
    description:
      'Sets deleted_at timestamp. Recommendation is not permanently removed.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Recommendation ID' })
  @ApiResponse({ status: 200, description: 'Recommendation deleted.' })
  @ApiResponse({ status: 404, description: 'Recommendation not found.' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.recommendationsService.remove(id);
  }
}

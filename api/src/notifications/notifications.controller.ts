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
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto';
import { SendNotificationDto } from '../notifications/dto/send-notification.dto';
import { QueryNotificationDto } from '../notifications/dto/query-notification.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('device-tokens')
  @Roles(UserRole.STUDENT, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Register a device token for push notifications',
    description:
      'Registers or updates an FCM device token for the authenticated user. Call this on app startup and whenever the token refreshes. Supports Android, iOS, and Web.',
  })
  @ApiResponse({ status: 201, description: 'Device token registered.' })
  registerDeviceToken(
    @Request() req: AuthenticatedRequest,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    return this.notificationsService.registerDeviceToken(req.user.id, dto);
  }

  @Delete('device-tokens/:token')
  @Roles(UserRole.STUDENT, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove a device token',
    description:
      'Deregisters an FCM token. Call this on logout to stop receiving push notifications on that device.',
  })
  @ApiParam({ name: 'token', type: String, description: 'FCM device token' })
  @ApiResponse({ status: 200, description: 'Device token removed.' })
  @ApiResponse({ status: 404, description: 'Token not found.' })
  removeDeviceToken(
    @Request() req: AuthenticatedRequest,
    @Param('token') token: string,
  ) {
    return this.notificationsService.removeDeviceToken(req.user.id, token);
  }

  @Get('device-tokens')
  @Roles(UserRole.STUDENT, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Get my registered device tokens',
    description: 'Returns all active device tokens for the authenticated user.',
  })
  @ApiResponse({ status: 200, description: 'List of device tokens.' })
  getMyDeviceTokens(@Request() req: AuthenticatedRequest) {
    return this.notificationsService.getMyDeviceTokens(req.user.id);
  }

  @Get('my')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary: 'Get my notifications',
    description:
      'Returns paginated list of notifications for the authenticated student, including unread count.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated notifications with unreadCount.',
  })
  findMyNotifications(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryNotificationDto,
  ) {
    return this.notificationsService.findMyNotifications(req.user.id, query);
  }

  @Get('my/:id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get a single notification (student)' })
  @ApiParam({ name: 'id', type: Number, description: 'Notification ID' })
  @ApiResponse({ status: 200, description: 'Notification details.' })
  @ApiResponse({ status: 404, description: 'Notification not found.' })
  findMyNotification(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.notificationsService.findOneNotification(id, req.user.id);
  }

  @Patch('my/:id/read')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark a notification as read',
    description:
      'Marks a single notification as read and sets readAt timestamp.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Notification ID' })
  @ApiResponse({ status: 200, description: 'Notification marked as read.' })
  markAsRead(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.notificationsService.markAsRead(id, req.user.id);
  }

  @Patch('my/read-all')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark all notifications as read',
    description:
      'Marks all unread notifications for the authenticated student as read.',
  })
  @ApiResponse({
    status: 200,
    description: 'All notifications marked as read.',
  })
  markAllAsRead(@Request() req: AuthenticatedRequest) {
    return this.notificationsService.markAllAsRead(req.user.id);
  }

  @Delete('my/:id')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a notification (student)' })
  @ApiParam({ name: 'id', type: Number, description: 'Notification ID' })
  @ApiResponse({ status: 200, description: 'Notification deleted.' })
  deleteNotification(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.notificationsService.deleteNotification(id, req.user.id);
  }

  @Post('admin/send')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: '[Admin] Send a notification to specific users or broadcast',
    description:
      'Sends push + in-app notifications to specified user IDs. Pass an empty userIds array to broadcast to all users.',
  })
  @ApiResponse({ status: 201, description: 'Notification sent.' })
  sendNotification(@Body() dto: SendNotificationDto) {
    return this.notificationsService.sendNotification(dto);
  }

  @Get('admin')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @ApiOperation({
    summary: '[Admin] Get all notifications',
    description:
      'Returns paginated list of all notifications across all users.',
  })
  @ApiResponse({ status: 200, description: 'Paginated notifications list.' })
  findAllNotifications(@Query() query: QueryNotificationDto) {
    return this.notificationsService.findAllNotifications(query);
  }

  @Delete('admin/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '[Admin] Soft-delete a notification',
    description:
      'Sets deleted_at timestamp. Notification is not permanently removed.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Notification ID' })
  @ApiResponse({ status: 200, description: 'Notification deleted.' })
  @ApiResponse({ status: 404, description: 'Notification not found.' })
  adminDeleteNotification(@Param('id', ParseIntPipe) id: number) {
    return this.notificationsService.adminDeleteNotification(id);
  }
}

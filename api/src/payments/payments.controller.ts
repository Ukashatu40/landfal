import type { AuthenticatedRequest } from 'src/common/interfaces/authenticated-request.interface';
import type { Request as ExpressRequest } from 'express';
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
  Headers,
  Req,
  BadRequestException,
  type RawBodyRequest,
  SerializeOptions,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { SubmitBankTransferDto } from './dto/submit-bank-transfer.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { UpdateManualPaymentStatusDto } from './dto/update-manual-payment-status.dto';
import { QueryPaymentDto } from './dto/query-payment.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { EmailVerifiedGuard } from '../common/guards/email-verified.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @Post('webhook/paystack')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  @ApiOperation({
    summary: 'Paystack webhook receiver',
    description:
      'Receives Paystack webhook events (charge.success, charge.failed). Validates x-paystack-signature header. Must be excluded from JWT auth in your guards.',
  })
  @ApiHeader({
    name: 'x-paystack-signature',
    description: 'HMAC SHA512 signature from Paystack',
    required: true,
  })
  @ApiResponse({ status: 200, description: 'Webhook received and processed.' })
  @ApiResponse({ status: 403, description: 'Invalid webhook signature.' })
  handlePaystackWebhook(
    @Req() req: RawBodyRequest<ExpressRequest>,
    @Headers('x-paystack-signature') signature: string,
  ) {
    return this.paymentsService.handlePaystackWebhook(
      this.getRawBody(req).toString('utf8'),
      signature,
    );
  }

  @Public()
  @Post('webhook/stripe')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  @ApiOperation({
    summary: 'Stripe webhook receiver',
    description:
      'Receives Stripe webhook events (payment_intent.succeeded, payment_intent.payment_failed, charge.refunded). Validates stripe-signature header. Must be excluded from JWT auth in your guards.',
  })
  @ApiHeader({
    name: 'stripe-signature',
    description: 'Stripe webhook signature from Stripe-Signature header',
    required: true,
  })
  @ApiResponse({ status: 200, description: 'Webhook received and processed.' })
  @ApiResponse({ status: 403, description: 'Invalid webhook signature.' })
  handleStripeWebhook(
    @Req() req: RawBodyRequest<ExpressRequest>,
    @Headers('stripe-signature') signature: string,
  ) {
    return this.paymentsService.handleStripeWebhook(
      this.getRawBody(req),
      signature,
    );
  }

  /**
   * Signature checks need the exact bytes the gateway sent. main.ts mounts
   * express.raw() on the webhook routes; Nest's own `rawBody` is the fallback.
   */
  private getRawBody(req: RawBodyRequest<ExpressRequest>): Buffer {
    const body: unknown = req.body;
    if (Buffer.isBuffer(body)) return body;
    if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
    throw new BadRequestException('Unable to read webhook payload.');
  }

  @Post(':id/pay')
  @UseGuards(JwtAuthGuard, RolesGuard, EmailVerifiedGuard)
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Pay an invoice online',
    description:
      'Starts a Paystack (NGN) or Stripe (USD, GBP, EUR, CAD, AUD) payment for an invoice staff raised for you. The amount is fixed by the invoice. Safe to call again to retry a failed attempt.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment (invoice) ID' })
  @ApiResponse({
    status: 200,
    description:
      'Paystack: authorizationUrl to redirect to. Stripe: clientSecret for Stripe Elements.',
  })
  payInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.payInvoice(req.user.id, req.user.email, id);
  }

  @Post('verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Verify an online payment',
    description:
      'For Paystack: pass the reference string. For Stripe: pass the PaymentIntent ID (pi_xxxxx). Auto-resolves the correct gateway from the stored payment record.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment verified and record updated.',
  })
  @ApiResponse({ status: 404, description: 'Payment not found.' })
  @ApiResponse({
    status: 502,
    description: 'Failed to connect to payment gateway.',
  })
  verifyOnlinePayment(
    @Request() req: AuthenticatedRequest,
    @Body() dto: VerifyPaymentDto,
  ) {
    return this.paymentsService.verifyOnlinePayment(req.user.id, dto);
  }

  @Post(':id/bank-transfer')
  @UseGuards(JwtAuthGuard, RolesGuard, EmailVerifiedGuard)
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('proof', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Pay an invoice by bank transfer',
    description:
      'Attach the transfer reference and, optionally, proof (PDF/JPG/PNG up to 5 MB). The invoice stays PENDING until finance confirms the transfer.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment (invoice) ID' })
  @ApiResponse({
    status: 200,
    description: 'Transfer recorded, awaiting confirmation.',
  })
  @ApiResponse({ status: 409, description: 'Duplicate manual reference.' })
  submitBankTransfer(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
    @Body() dto: SubmitBankTransferDto,
    @UploadedFile() proof?: Express.Multer.File,
  ) {
    return this.paymentsService.submitBankTransfer(req.user.id, id, dto, proof);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get my payments',
    description:
      'Returns paginated list of all payments for the authenticated student. Supports filtering by status, type, method, gateway, currency, applicationId.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of student payments.',
  })
  findMyPayments(
    @Request() req: AuthenticatedRequest,
    @Query() query: QueryPaymentDto,
  ) {
    return this.paymentsService.findMyPayments(req.user.id, query);
  }

  @Get('my/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get a single payment (student)',
    description:
      'Returns one payment. Returns 403 if the payment does not belong to the student.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  @ApiResponse({ status: 200, description: 'Payment details.' })
  @ApiResponse({ status: 403, description: 'Not your payment.' })
  @ApiResponse({ status: 404, description: 'Payment not found.' })
  findMyPayment(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.findMyPayment(id, req.user.id);
  }

  @Get('my/:id/proof')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Short-lived link to my proof of payment',
    description: 'Proofs are private; the link expires after 5 minutes.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  getMyProof(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.getMyProofUrl(id, req.user.id);
  }

  @Get('my/:id/receipt')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get the receipt for a paid payment (student)',
    description: 'Only available once the payment status is PAID.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  @ApiResponse({ status: 200, description: 'Receipt details.' })
  @ApiResponse({ status: 400, description: 'Payment is not paid.' })
  getMyReceipt(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.getMyReceipt(id, req.user.id);
  }

  @Post('admin/invoices')
  @SerializeOptions({ groups: ['admin'] })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Raise an invoice for a student (admin)',
    description:
      'Creates a PENDING payment with a staff-set amount and notifies the student. The student then pays it online or by bank transfer.',
  })
  @ApiResponse({ status: 201, description: 'Invoice created.' })
  createInvoice(
    @Body() dto: CreateInvoiceDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.createInvoice(dto, req.user.id);
  }

  @Get('admin')
  @SerializeOptions({ groups: ['admin'] })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '[Admin] Get all payments',
    description:
      'Returns paginated list of all payments. Supports filtering by status, type, method, gateway, currency, userId, applicationId.',
  })
  @ApiResponse({ status: 200, description: 'Paginated payments list.' })
  findAll(@Query() query: QueryPaymentDto) {
    return this.paymentsService.findAll(query);
  }

  @Get('admin/:id/proof')
  @SerializeOptions({ groups: ['admin'] })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Short-lived link to a payment proof (admin)' })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  getAdminProof(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.getAdminProofUrl(id);
  }

  @Get('admin/:id')
  @SerializeOptions({ groups: ['admin'] })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '[Admin] Get a single payment with full relations',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  @ApiResponse({ status: 200, description: 'Full payment details.' })
  @ApiResponse({ status: 404, description: 'Payment not found.' })
  findOneAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.findOneAdmin(id);
  }

  @Patch('admin/:id/status')
  @SerializeOptions({ groups: ['admin'] })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '[Admin] Approve or reject a manual payment',
    description:
      'Updates the status of a manual payment to PAID, FAILED, or REFUNDED. Only applicable to MANUAL payment method.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  @ApiResponse({ status: 200, description: 'Payment status updated.' })
  @ApiResponse({ status: 400, description: 'Not a manual payment.' })
  @ApiResponse({ status: 409, description: 'Payment already marked as PAID.' })
  updateManualPaymentStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateManualPaymentStatusDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.paymentsService.updateManualPaymentStatus(id, dto, req.user.id);
  }

  @Delete('admin/:id')
  @SerializeOptions({ groups: ['admin'] })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.FINANCE_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '[Admin] Soft-delete a payment',
    description:
      'Sets deleted_at timestamp. Payment is not permanently removed.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Payment ID' })
  @ApiResponse({ status: 200, description: 'Payment deleted.' })
  @ApiResponse({ status: 404, description: 'Payment not found.' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.remove(id);
  }
}

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

/**
 * Last-resort filter. Known HTTP errors pass through untouched; database and
 * unexpected errors are mapped to safe client messages so SQL, stack traces
 * and internals never reach the response body (they are logged server-side).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'InternalServerError';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as Record<string, any>;
        message = responseObj.message || exception.message;
        error = responseObj.error || exception.name;
      }
    } else if (exception instanceof QueryFailedError) {
      const mapped = this.mapDatabaseError(exception);
      status = mapped.status;
      message = mapped.message;
      error = 'DatabaseError';
    } else if (this.isHttpError(exception)) {
      // Errors raised by Express middleware (e.g. malformed JSON, oversized
      // payloads) carry their own 4xx status and a safe message.
      status = exception.status ?? exception.statusCode;
      message = exception.message;
      error = exception.name;
    }

    const summary = `${request.method} ${request.url} - ${status} - ${
      exception instanceof Error ? exception.message : String(exception)
    }`;

    // Client errors are routine; only server faults warrant an error + stack.
    if (status >= 500) {
      this.logger.error(
        summary,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(summary);
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private isHttpError(
    exception: unknown,
  ): exception is Error & { status?: number; statusCode?: number } {
    if (!(exception instanceof Error)) return false;
    const { status, statusCode } = exception as any;
    const code = status ?? statusCode;
    return Number.isInteger(code) && code >= 400 && code < 500;
  }

  private mapDatabaseError(exception: QueryFailedError): {
    status: number;
    message: string;
  } {
    const code = (exception as any).code as string | undefined;

    switch (code) {
      case 'ER_DUP_ENTRY':
        return {
          status: HttpStatus.CONFLICT,
          message: 'A record with the same unique value already exists.',
        };
      case 'ER_NO_REFERENCED_ROW_2':
        return {
          status: HttpStatus.BAD_REQUEST,
          message: 'A referenced resource does not exist.',
        };
      case 'ER_ROW_IS_REFERENCED_2':
        return {
          status: HttpStatus.CONFLICT,
          message:
            'This record is in use by other records and cannot be removed.',
        };
      case 'ER_BAD_NULL_ERROR':
        return {
          status: HttpStatus.BAD_REQUEST,
          message: 'A required field is missing.',
        };
      default:
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          message: 'A database error occurred.',
        };
    }
  }
}

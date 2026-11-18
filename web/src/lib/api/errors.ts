export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details: string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Turns the API's `message` (string or validation array) into a human sentence. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) {
    return error.details.length > 1 ? error.details.join(' ') : error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

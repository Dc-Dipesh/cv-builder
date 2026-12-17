import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { apiErrorSchema, paginated } from '@europass/shared';
import type { z } from 'zod';

const ERROR_DESCRIPTIONS: Record<number, string> = {
  400: 'The request is not valid',
  401: 'Not signed in, or the session has ended',
  403: 'Not allowed for this account',
  404: 'Not found, or belongs to someone else',
  409: 'Conflicts with the current state',
  413: 'The upload is too large',
  422: 'The CV is missing required details',
  429: 'Too many attempts',
};

/** Documents the success body and the errors a route can return. */
export function ApiResult(schema: z.ZodType, options: { status?: number; errors?: number[] } = {}) {
  return applyDecorators(
    ApiResponse({ status: options.status ?? 200, description: 'Success', standardSchema: schema }),
    ...(options.errors ?? []).map((status) =>
      ApiResponse({
        status,
        description: ERROR_DESCRIPTIONS[status] ?? 'Error',
        standardSchema: apiErrorSchema,
      }),
    ),
  );
}

export function ApiPage(item: z.ZodType) {
  return ApiResult(paginated(item), { errors: [400] });
}

/** For controllers that need an access token. */
export function ApiAuthenticated() {
  return applyDecorators(
    ApiBearerAuth(),
    ApiResponse({ status: 401, description: ERROR_DESCRIPTIONS[401], standardSchema: apiErrorSchema }),
    ApiResponse({ status: 403, description: ERROR_DESCRIPTIONS[403], standardSchema: apiErrorSchema }),
  );
}

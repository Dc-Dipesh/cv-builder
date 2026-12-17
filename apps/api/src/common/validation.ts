import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ApiException } from './api.exception.js';

type IssuePath = readonly (PropertyKey | { key: PropertyKey })[] | undefined;

export function formatPath(path: IssuePath): string {
  return (path ?? [])
    .map((segment) => String(typeof segment === 'object' ? segment.key : segment))
    .join('.');
}

/** Validates every parameter declared with a `schema` and reports all problems at once. */
export const requestValidationPipe = new StandardSchemaValidationPipe({
  transform: true,
  exceptionFactory: (issues) =>
    ApiException.invalid(
      issues.slice(0, 50).map(({ path, message }) => ({ path: formatPath(path), message })),
    ),
});

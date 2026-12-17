import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';
import { ApiError } from '@/lib/api-error';

/**
 * Puts the server's field errors on the matching fields. Returns the error when it does not belong
 * to any field on this form, so the caller can show it for the form as a whole.
 */
export function applyServerErrors<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, 'setError' | 'getValues'>,
  error: unknown,
): unknown {
  if (!(error instanceof ApiError)) return error;
  const fields = error.details.filter(({ path }) => path in form.getValues());
  fields.forEach(({ path, message }, index) =>
    form.setError(path as FieldPath<T>, { type: 'server', message }, { shouldFocus: index === 0 }),
  );
  return fields.length > 0 ? null : error;
}

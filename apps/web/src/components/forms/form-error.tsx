import { errorMessage } from '@/lib/api-error';

/** The problem with a form as a whole. Problems with one field are shown beside that field. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-md bg-bad-wash px-3 py-2 text-sm text-bad">
      {errorMessage(error)}
    </p>
  );
}

import { Copy, KeyRound } from 'lucide-react';
import { useFormContext } from 'react-hook-form';
import { toast } from 'sonner';
import { CheckboxField, PasswordField } from '@/components/forms/fields';
import { Button } from '@/components/ui/button';
import { generatePassword } from '@/utils/password';

interface PasswordValues {
  password: string;
  mustChangePassword: boolean;
}

/** Setting a password for someone else: used when creating a user and when resetting one. */
export function PasswordFields() {
  const { setValue } = useFormContext<PasswordValues>();
  return (
    <>
      <PasswordField<PasswordValues>
        name="password"
        label="Temporary password"
        autoComplete="new-password"
        hint="At least 10 characters, with upper and lower case letters and a number."
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          setValue('password', generatePassword(), { shouldDirty: true, shouldValidate: true })
        }
      >
        <KeyRound aria-hidden /> Generate a password
      </Button>
      <CheckboxField<PasswordValues>
        name="mustChangePassword"
        label="Ask for a new password at the next sign-in"
      />
    </>
  );
}

/** The password is not stored in readable form, so this is the only time it can be copied. */
export function SignInDetails({ email, password }: { email: string; password: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Email: ${email}\nPassword: ${password}`);
      toast.success('Sign-in details copied');
    } catch {
      toast.error('Copying is blocked in this browser. Select the text instead.');
    }
  };
  return (
    <div className="space-y-3">
      <dl className="rounded-md bg-muted px-4 py-3">
        <dt className="text-sm text-muted-foreground">Email</dt>
        <dd className="break-all">{email}</dd>
        <dt className="mt-2 text-sm text-muted-foreground">Password</dt>
        <dd className="font-medium break-all select-all">{password}</dd>
      </dl>
      <Button variant="outline" size="sm" onClick={() => void copy()}>
        <Copy aria-hidden /> Copy both
      </Button>
    </div>
  );
}

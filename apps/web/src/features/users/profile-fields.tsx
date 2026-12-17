import type { RoleName } from '@europass/shared';
import { SelectField, TextField } from '@/components/forms/fields';

export interface ProfileValues {
  fullName: string;
  email: string;
  phone?: string;
  role: RoleName;
}

export const ROLE_OPTIONS = [
  { value: 'USER', label: 'User' },
  { value: 'ADMIN', label: 'Administrator' },
] as const;

export function ProfileFields() {
  return (
    <>
      <TextField<ProfileValues> name="fullName" label="Full name" maxLength={120} autoComplete="off" />
      <TextField<ProfileValues> name="email" label="Email" type="email" autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField<ProfileValues>
          name="phone"
          label="Phone (optional)"
          type="tel"
          maxLength={32}
          autoComplete="off"
        />
        <SelectField<ProfileValues>
          name="role"
          label="Role"
          options={ROLE_OPTIONS}
        />
      </div>
    </>
  );
}

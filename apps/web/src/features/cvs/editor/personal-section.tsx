import type { CvData } from '@europass/shared';
import { TextField } from '@/components/forms/fields';
import { today } from '@/utils/dates';
import { PhotoField } from './photo-field';

const Text = TextField<CvData>;

export function PersonalSection() {
  return (
    <div className="space-y-8">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <PhotoField />
        <Text name="personal.firstName" label="First name" maxLength={80} autoComplete="given-name" />
        <Text name="personal.lastName" label="Last name" maxLength={80} autoComplete="family-name" />
        <Text
          name="personal.headline"
          label="Professional title"
          placeholder="Such as registered nurse"
          maxLength={160}
          className="sm:col-span-2"
        />
      </div>
      <fieldset className="grid items-start gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-semibold">Contact</legend>
        <Text name="personal.email" label="Email" type="email" maxLength={254} autoComplete="email" />
        <Text name="personal.phone" label="Phone" type="tel" maxLength={32} autoComplete="tel" />
        <Text
          name="personal.address"
          label="Street address"
          maxLength={200}
          autoComplete="street-address"
          className="sm:col-span-2"
        />
        <Text
          name="personal.postalCode"
          label="Postal code"
          maxLength={20}
          autoComplete="postal-code"
        />
        <Text name="personal.city" label="City" maxLength={100} autoComplete="address-level2" />
        <Text
          name="personal.country"
          label="Country"
          maxLength={100}
          autoComplete="country-name"
          className="sm:col-span-2"
        />
        <Text
          name="personal.website"
          label="Website"
          inputMode="url"
          maxLength={500}
          placeholder="example.com"
          className="sm:col-span-2"
        />
        <Text
          name="personal.linkedin"
          label="LinkedIn"
          inputMode="url"
          maxLength={500}
          placeholder="linkedin.com/in/your-name"
        />
        <Text
          name="personal.github"
          label="GitHub"
          inputMode="url"
          maxLength={500}
          placeholder="github.com/your-name"
        />
      </fieldset>
      <fieldset className="grid items-start gap-4 sm:grid-cols-2">
        <legend className="mb-1 font-semibold">Personal details</legend>
        <p className="text-sm text-muted-foreground sm:col-span-2">
          All optional. Many employers prefer CVs without them.
        </p>
        <Text name="personal.dateOfBirth" label="Date of birth" type="date" max={today()} />
        <Text name="personal.nationality" label="Nationality" maxLength={100} />
        <Text name="personal.gender" label="Gender" maxLength={40} />
        <Text
          name="personal.drivingLicence"
          label="Driving licence"
          placeholder="Such as A, B"
          maxLength={60}
        />
      </fieldset>
    </div>
  );
}

import type { CvData } from '@europass/shared';
import { cn } from 'cn';
import { useId, useState } from 'react';
import { Controller, type FieldPath } from 'react-hook-form';
import { CheckboxField } from '@/components/forms/fields';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCvForm } from './editor-context';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
].map((label, index) => ({ value: String(index + 1).padStart(2, '0'), label }));
const NO_MONTH = 'none';

interface PartialDateFieldProps {
  name: FieldPath<CvData>;
  label: string;
  disabled?: boolean;
}

/** A year, or a month and a year. People rarely remember more about a job from ten years ago. */
export function PartialDateField({ name, label, disabled }: PartialDateFieldProps) {
  const { control } = useCvForm();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <PartialDateInput
          label={label}
          value={String(field.value ?? '')}
          error={fieldState.error?.message}
          disabled={disabled}
          inputRef={field.ref}
          onChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}

interface PartialDateInputProps {
  label: string;
  value: string;
  error?: string;
  disabled?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

export function PartialDateInput({
  label,
  value,
  error,
  disabled,
  inputRef,
  onChange,
  onBlur,
}: PartialDateInputProps) {
  const id = useId();
  const [year = '', savedMonth = ''] = value.split('-');
  // A month chosen before the year is typed has no place in the value yet, so it waits here.
  const [month, setMonth] = useState(savedMonth);
  const combine = (nextYear: string, nextMonth: string) =>
    onChange(nextYear && nextMonth ? `${nextYear}-${nextMonth}` : nextYear);

  return (
    <fieldset disabled={disabled} className={cn('min-w-0', disabled && 'opacity-60')}>
      <legend className="mb-1.5 text-sm leading-none font-medium">{label}</legend>
      <div className="flex gap-2">
        <Select
          value={month || NO_MONTH}
          disabled={disabled}
          onValueChange={(next) => {
            const nextMonth = next === NO_MONTH ? '' : next;
            setMonth(nextMonth);
            combine(year, nextMonth);
          }}
        >
          <SelectTrigger aria-label={`${label}: month`} className="min-w-0 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_MONTH}>No month</SelectItem>
            {MONTHS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          ref={inputRef}
          aria-label={`${label}: year`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          inputMode="numeric"
          autoComplete="off"
          placeholder="Year"
          maxLength={4}
          value={year}
          onChange={(event) => combine(event.target.value.replace(/\D/g, ''), month)}
          onBlur={onBlur}
          className="w-20"
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

type PeriodPath = `${'workExperience' | 'education' | 'projects' | 'volunteering'}.${number}`;

export function PeriodFields({ path, currentLabel }: { path: PeriodPath; currentLabel: string }) {
  const isCurrent = useCvForm().watch(`${path}.current`);
  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <PartialDateField name={`${path}.startDate`} label="Start" />
        <PartialDateField name={`${path}.endDate`} label="End" disabled={isCurrent} />
      </div>
      <CheckboxField<CvData> name={`${path}.current`} label={currentLabel} />
    </div>
  );
}

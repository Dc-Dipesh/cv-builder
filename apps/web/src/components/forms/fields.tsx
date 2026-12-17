import { cn } from 'cn';
import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';
import {
  Controller,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
  useFormContext,
} from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export interface FieldProps<T extends FieldValues> {
  name: FieldPath<T>;
  label: string;
  hint?: React.ReactNode;
  className?: string;
}

interface ControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

/** Label, control, hint and error, wired together for screen readers. */
function Field<T extends FieldValues>({
  name,
  label,
  hint,
  className,
  children,
}: FieldProps<T> & {
  children: (field: ControllerRenderProps<T, FieldPath<T>>, control: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const { control } = useFormContext<T>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const message = fieldState.error?.message;
        const describedBy = [message && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');
        return (
          <div className={cn('min-w-0 space-y-1.5', className)}>
            <Label htmlFor={id}>{label}</Label>
            {children(field, {
              id,
              'aria-invalid': Boolean(message),
              'aria-describedby': describedBy || undefined,
            })}
            {message && (
              <p id={`${id}-error`} className="text-sm text-destructive">
                {message}
              </p>
            )}
            {hint && (
              <p id={`${id}-hint`} className="text-sm text-muted-foreground">
                {hint}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}

type TextFieldProps<T extends FieldValues> = FieldProps<T> &
  Pick<
    React.ComponentProps<'input'>,
    'type' | 'autoComplete' | 'inputMode' | 'maxLength' | 'placeholder' | 'autoFocus' | 'max'
  >;

export function TextField<T extends FieldValues>({
  name,
  label,
  hint,
  className,
  ...input
}: TextFieldProps<T>) {
  return (
    <Field name={name} label={label} hint={hint} className={className}>
      {(field, control) => <Input {...input} {...control} {...field} value={field.value ?? ''} />}
    </Field>
  );
}

export function PasswordField<T extends FieldValues>({
  autoComplete,
  ...props
}: FieldProps<T> & { autoComplete: 'current-password' | 'new-password' | 'off' }) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <Field {...props}>
      {(field, control) => (
        <div className="relative">
          <Input
            {...control}
            {...field}
            type={isVisible ? 'text' : 'password'}
            autoComplete={autoComplete}
            maxLength={128}
            className="pr-11"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-0.5 right-0.5 text-muted-foreground"
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            onClick={() => setIsVisible((visible) => !visible)}
          >
            {isVisible ? <EyeOff /> : <Eye />}
          </Button>
        </div>
      )}
    </Field>
  );
}

export function TextareaField<T extends FieldValues>({
  rows = 4,
  maxLength,
  ...props
}: FieldProps<T> & { rows?: number; maxLength?: number }) {
  return (
    <Field {...props}>
      {(field, control) => (
        <Textarea {...control} {...field} value={field.value ?? ''} rows={rows} maxLength={maxLength} />
      )}
    </Field>
  );
}

// Radix reserves the empty string for "nothing chosen", which here is a real, selectable value.
const NONE = '__none__';

export function SelectField<T extends FieldValues>({
  options,
  noneLabel,
  ...props
}: FieldProps<T> & {
  options: readonly { value: string; label: string }[];
  /** Offers a choice that stores an empty string. */
  noneLabel?: string;
}) {
  return (
    <Field {...props}>
      {({ ref, value, onChange, onBlur, disabled }, control) => (
        <Select
          value={value === '' && noneLabel ? NONE : value}
          onValueChange={(next) => onChange(next === NONE ? '' : next)}
          disabled={disabled}
        >
          <SelectTrigger ref={ref} {...control} onBlur={onBlur} className="w-full">
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
          <SelectContent>
            {noneLabel && <SelectItem value={NONE}>{noneLabel}</SelectItem>}
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

export function CheckboxField<T extends FieldValues>({ name, label, hint, className }: FieldProps<T>) {
  const id = useId();
  const { control } = useFormContext<T>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className={cn('flex items-start gap-2.5', className)}>
          <Checkbox
            id={id}
            ref={field.ref}
            checked={field.value}
            onBlur={field.onBlur}
            onCheckedChange={(checked) => field.onChange(checked === true)}
            aria-describedby={hint ? `${id}-hint` : undefined}
            className="mt-0.5 bg-card"
          />
          <div>
            <Label htmlFor={id} className="leading-5 font-normal">
              {label}
            </Label>
            {hint && (
              <p id={`${id}-hint`} className="text-sm text-muted-foreground">
                {hint}
              </p>
            )}
          </div>
        </div>
      )}
    />
  );
}

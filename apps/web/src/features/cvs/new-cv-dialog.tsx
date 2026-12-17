import { zodResolver } from '@hookform/resolvers/zod';
import { type CreateCvInput, createCvSchema, type CvTemplate } from '@europass/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { cn } from 'cn';
import { useId } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { TextField } from '@/components/forms/fields';
import { FormError } from '@/components/forms/form-error';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cvsService } from '@/services/cvs.service';
import { templatesQuery } from './queries';

export function NewCvDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <NewCvForm onCancel={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function NewCvForm({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const templates = useQuery(templatesQuery());
  const form = useForm<CreateCvInput>({
    resolver: zodResolver(createCvSchema),
    defaultValues: { title: '', templateId: undefined },
  });
  const create = useMutation({
    mutationFn: cvsService.create,
    onSuccess: (cv) => navigate({ to: '/cvs/$cvId', params: { cvId: cv.id } }),
  });
  const available = templates.data?.filter(({ isActive }) => isActive);
  const picked = useWatch({ control: form.control, name: 'templateId' });
  const chosen = picked ?? available?.find(({ isDefault }) => isDefault)?.id;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={form.handleSubmit((values) => create.mutate({ ...values, templateId: chosen }))}
      >
        <DialogHeader>
          <DialogTitle>New CV</DialogTitle>
          <DialogDescription>
            Writing and previewing is free. You are charged once, when you first download it.
          </DialogDescription>
        </DialogHeader>
        <TextField<CreateCvInput>
          name="title"
          label="Title"
          hint="Only for your own list, such as “Nurse, Germany”."
          maxLength={120}
          autoComplete="off"
          autoFocus
        />
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Template</legend>
          <div className="space-y-2">
            {!available && !templates.error && <Skeleton className="h-36 w-full" />}
            {available?.map((template) => (
              <TemplateOption
                key={template.id}
                template={template}
                checked={template.id === chosen}
                onChoose={() => form.setValue('templateId', template.id)}
              />
            ))}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">You can switch at any time.</p>
        </fieldset>
        <FormError error={create.error ?? templates.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Creating CV' : 'Create CV'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

interface TemplateOptionProps {
  template: CvTemplate;
  checked: boolean;
  onChoose: () => void;
}

function TemplateOption({ template, checked, onChoose }: TemplateOptionProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex items-start gap-3 rounded-md border px-3 py-2.5 has-focus-visible:ring-2 has-focus-visible:ring-ring',
        checked ? 'border-primary bg-accent' : 'hover:bg-muted',
      )}
    >
      <input
        id={id}
        type="radio"
        name="template"
        checked={checked}
        onChange={onChoose}
        className="mt-1 size-4 accent-primary"
      />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{template.name}</span>
        <span className="block text-sm text-muted-foreground">{template.description}</span>
      </span>
      <span
        aria-hidden
        className="mt-1 size-4 shrink-0 rounded-[3px]"
        style={{ background: template.accentColor }}
      />
    </label>
  );
}

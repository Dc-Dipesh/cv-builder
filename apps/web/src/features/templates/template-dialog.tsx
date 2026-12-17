import { zodResolver } from '@hookform/resolvers/zod';
import { type CvTemplate, hexColorSchema } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { CheckboxField, TextareaField, TextField } from '@/components/forms/fields';
import { FormError } from '@/components/forms/form-error';
import { applyServerErrors } from '@/components/forms/server-errors';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { templatesService } from '@/services/templates.service';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter a name').max(80, 'Use at most 80 characters'),
    description: z.string().trim().max(300, 'Use at most 300 characters'),
    accentColor: hexColorSchema,
    isActive: z.boolean(),
    isDefault: z.boolean(),
  })
  .refine(({ isActive, isDefault }) => isActive || !isDefault, {
    path: ['isActive'],
    message: 'The default template must be available',
  });
type FormValues = z.infer<typeof schema>;

interface TemplateDialogProps {
  template: CvTemplate | null;
  onClose: () => void;
}

export function TemplateDialog({ template, onClose }: TemplateDialogProps) {
  return (
    <Dialog open={template !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{template && <TemplateForm template={template} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function TemplateForm({ template, onClose }: { template: CvTemplate; onClose: () => void }) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: template.name,
      description: template.description,
      accentColor: template.accentColor,
      isActive: template.isActive,
      isDefault: template.isDefault,
    },
  });
  const [problem, setProblem] = useState<unknown>(null);
  const accent = useWatch({ control: form.control, name: 'accentColor' });
  const update = useMutation({
    mutationFn: ({ isDefault, ...values }: FormValues) =>
      templatesService.update(template.id, {
        ...values,
        ...(isDefault && !template.isDefault && { isDefault: true }),
      }),
    onMutate: () => setProblem(null),
    onSuccess: ({ name }) => {
      toast.success(`${name} saved`);
      onClose();
    },
    onError: (error) => setProblem(applyServerErrors(form, error)),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => update.mutate(values))}
      >
        <DialogHeader>
          <DialogTitle>Edit template</DialogTitle>
          <DialogDescription>
            Name and colour also change for existing CVs, the next time they are downloaded.
          </DialogDescription>
        </DialogHeader>
        <TextField<FormValues> name="name" label="Name" maxLength={80} />
        <TextareaField<FormValues> name="description" label="Description" rows={2} maxLength={300} />
        <div className="flex items-start gap-3">
          <TextField<FormValues>
            name="accentColor"
            label="Accent colour"
            maxLength={7}
            hint="Titles are darkened automatically when the colour is too light to read."
            className="flex-1"
          />
          <input
            type="color"
            aria-label="Pick the accent colour"
            value={/^#[0-9a-f]{6}$/i.test(accent) ? accent : '#000000'}
            onChange={(event) =>
              form.setValue('accentColor', event.target.value.toUpperCase(), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            className="mt-6.5 h-9 w-12 cursor-pointer rounded-md border border-input bg-card p-1"
          />
        </div>
        {template.isDefault ? (
          <p className="text-sm text-muted-foreground">
            This is the default template. To change that, make another one the default.
          </p>
        ) : (
          <>
            <CheckboxField<FormValues>
              name="isActive"
              label="Available to users"
              hint="CVs that already use it keep working."
            />
            <CheckboxField<FormValues> name="isDefault" label="Use for new CVs unless another is chosen" />
          </>
        )}
        {form.formState.errors.isActive && (
          <p role="alert" className="text-sm text-destructive">
            {form.formState.errors.isActive.message}
          </p>
        )}
        <FormError error={problem} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? 'Saving' : 'Save template'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

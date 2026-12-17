import { zodResolver } from '@hookform/resolvers/zod';
import { type LoginInput, loginSchema } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
import { PasswordField, TextField } from '@/components/forms/fields';
import { FormError } from '@/components/forms/form-error';
import { Button } from '@/components/ui/button';
import { authService } from '@/services/auth.service';
import { startSession } from './session';

export function LoginForm({ onSignedIn }: { onSignedIn: () => void }) {
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const login = useMutation({
    mutationFn: authService.login,
    onSuccess: (session) => {
      startSession(session);
      onSignedIn();
    },
    onError: () => form.resetField('password'),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => login.mutate(values))}
      >
        <TextField<LoginInput>
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
        />
        <PasswordField<LoginInput>
          name="password"
          label="Password"
          autoComplete="current-password"
        />
        <FormError error={login.error} />
        <Button type="submit" size="lg" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </FormProvider>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  REGISTERABLE_ROLES,
  type RegisterableRole,
} from '@scoutbook/types';
import { z } from 'zod';
import { Button } from '@scoutbook/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@scoutbook/ui/components/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@scoutbook/ui/components/field';
import { Input } from '@scoutbook/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@scoutbook/ui/components/select';
import { useAuth } from '@web/auth/AuthContext';
import { ROLE_LABELS } from '@web/lib/labels';

const registerSchema = z.object({
  email: z.email({ error: 'Enter a valid email address' }),
  password: z
    .string()
    .min(8, { error: 'Password must be at least 8 characters' }),
  role: z.enum(['PO', 'PM', 'DEVELOPER', 'QA', 'DESIGNER', 'TECH_LEAD']),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const {
    register: registerField,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      password: '',
      role: 'DEVELOPER',
    },
    mode: 'onTouched',
  });

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(values: RegisterFormValues) {
    try {
      await register(values);
      void navigate('/login', {
        replace: true,
        state: {
          registered: true,
          message: 'Awaiting admin approval. An Admin must Activate your account before you can sign in.',
        },
      });
    } catch {
      // Toast shown by HTTP interceptor
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-8 sm:py-10">
      <Card className="mx-auto w-full max-w-md shadow-lg">
        <CardHeader className="space-y-1">
          <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            Scoutbook
          </p>
          <CardTitle className="text-2xl font-semibold tracking-tight">
            Create account
          </CardTitle>
          <CardDescription>
            Pick your role — an Admin must confirm before you can sign in.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            id="register-form"
            className="space-y-4"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <FieldGroup>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="register-email">Email</FieldLabel>
                <Input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  className="min-h-10"
                  aria-invalid={!!errors.email}
                  disabled={isSubmitting}
                  placeholder="you@team.example"
                  {...registerField('email')}
                />
                <FieldError errors={[errors.email]} />
              </Field>

              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="register-password">Password</FieldLabel>
                <Input
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  className="min-h-10"
                  aria-invalid={!!errors.password}
                  disabled={isSubmitting}
                  {...registerField('password')}
                />
                <FieldDescription>At least 8 characters.</FieldDescription>
                <FieldError errors={[errors.password]} />
              </Field>

              <Field data-invalid={!!errors.role}>
                <FieldLabel>Role</FieldLabel>
                <Controller
                  control={control}
                  name="role"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) =>
                        field.onChange(value as RegisterableRole)
                      }
                      disabled={isSubmitting}
                    >
                      <SelectTrigger
                        className="min-h-10 w-full"
                        aria-invalid={!!errors.role}
                      >
                        <SelectValue placeholder="Your role" />
                      </SelectTrigger>
                      <SelectContent>
                        {REGISTERABLE_ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.role]} />
              </Field>
            </FieldGroup>
          </form>
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button
            type="submit"
            form="register-form"
            className="min-h-11 w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            Create account
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="underline underline-offset-2">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}

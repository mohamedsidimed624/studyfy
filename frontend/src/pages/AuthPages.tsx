import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Logo } from '../components/AppShell';
import { Banner, Button, Card, TextField } from '../components/ui';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});
const registerSchema = z.object({
  displayName: z.string().trim().max(80, 'At most 80 characters').optional(),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'At most 72 characters'),
});

function AuthLayout({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Logo />
      <div>
        <h1 className="text-3xl">{title}</h1>
        <p className="mt-1 text-graphite">{intro}</p>
      </div>
      <Card className="p-5">{children}</Card>
      <p className="text-xs text-graphite">
        Studyfy plans around the limits you set and asks before changing your plan. It does not diagnose anything, and
        energy check-ins are only used to size your day.
      </p>
    </main>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const deleted = (useLocation().state as { deleted?: boolean } | null)?.deleted === true;
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    setError(null);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    }
  });
  return (
    <AuthLayout title="Welcome back" intro="Sign in to see today's plan.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {deleted && <Banner tone="positive" role="status">Your account and all its data were deleted.</Banner>}
        {error && <Banner tone="error" role="alert">{error}</Banner>}
        <TextField label="Email" type="email" autoComplete="email" error={form.formState.errors.email?.message} {...form.register('email')} />
        <TextField label="Password" type="password" autoComplete="current-password" error={form.formState.errors.password?.message} {...form.register('password')} />
        <Button type="submit" loading={form.formState.isSubmitting}>Sign in</Button>
        <p className="text-sm text-graphite">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });
  const onSubmit = form.handleSubmit(async ({ email, password, displayName }) => {
    setError(null);
    try {
      await signUp(email, password, displayName || undefined);
      navigate('/onboarding', { replace: true });
    } catch (e) {
      if (e instanceof ApiError) {
        e.fieldErrors.forEach((f) => form.setError(f.field as 'email' | 'password' | 'displayName', { message: f.message }));
        setError(e.fieldErrors.length ? null : e.message);
      } else setError('Something went wrong.');
    }
  });
  return (
    <AuthLayout title="Plan a week you can actually do" intro="Create an account. It takes about three minutes to set up your plan.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error && <Banner tone="error" role="alert">{error}</Banner>}
        <TextField label="What should we call you?" optional autoComplete="nickname" error={form.formState.errors.displayName?.message} {...form.register('displayName')} />
        <TextField label="Email" type="email" autoComplete="email" error={form.formState.errors.email?.message} {...form.register('email')} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." error={form.formState.errors.password?.message} {...form.register('password')} />
        <Button type="submit" loading={form.formState.isSubmitting}>Create account</Button>
        <p className="text-sm text-graphite">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

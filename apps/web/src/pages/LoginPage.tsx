import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  LoginForm,
  type LoginFormValues,
} from '@web/components/login-form';
import { useAuth } from '@web/auth/AuthContext';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const registeredMessage =
    (location.state as { message?: string } | null)?.message ?? null;

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(values: LoginFormValues) {
    try {
      await login(values);
      navigate('/', { replace: true });
    } catch {
      // Toast shown by HTTP interceptor
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-10">
      {registeredMessage ? (
        <p className="mb-4 max-w-md text-center text-sm text-muted-foreground">
          {registeredMessage}
        </p>
      ) : null}
      <LoginForm onSubmit={onSubmit} />
    </div>
  );
}

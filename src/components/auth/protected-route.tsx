import { Navigate, useLocation } from 'react-router-dom'
import { useAuth, isPreviewEnabled } from '@/lib/auth'

export function ProtectedRoute({
  children,
  permission,
}: {
  children: React.ReactNode
  permission?: string
}) {
  const { loading, user, isConfigured, hasPermission, authError, retryProfile } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">
        Loading session…
      </div>
    )
  }

  if (authError) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-4">
        <div className="surface max-w-md rounded-2xl p-8 text-center">
          <h1 className="text-xl font-semibold text-foreground">Could not load your profile</h1>
          <p className="mt-2 text-sm text-muted-foreground">{authError}</p>
          <button
            type="button"
            onClick={retryProfile}
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!isConfigured && !isPreviewEnabled) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-4">
        <div className="surface max-w-md rounded-2xl p-8 text-center">
          <h1 className="text-xl font-semibold text-foreground">Application is not configured</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to use this app.
          </p>
        </div>
      </div>
    )
  }

  if (isConfigured && !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (permission && !hasPermission(permission)) {
    return (
      <div className="surface mx-auto max-w-lg rounded-2xl p-8 text-center">
        <h1 className="text-xl font-semibold text-foreground">Access denied</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You do not have permission to view this page.
        </p>
      </div>
    )
  }

  return <>{children}</>
}

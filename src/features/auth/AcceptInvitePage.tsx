import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { requireSupabase } from '@/lib/supabase'
import { newPasswordSchema } from '@/lib/validation'

export function AcceptInvitePage() {
  const { loading, user, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [needsRetry, setNeedsRetry] = useState(false)

  useEffect(() => {
    if (!loading && user) {
      // session present from invite link
    }
  }, [loading, user])

  const activate = async () => {
    setError(null)
    setNeedsRetry(false)
    setSubmitting(true)
    const { error: rpcError } = await requireSupabase().rpc('accept_invitation')
    if (rpcError) {
      setError(rpcError.message || 'Could not activate your account. Please try again.')
      setNeedsRetry(true)
      setSubmitting(false)
      return
    }
    setSubmitting(false)
    navigate('/app/dashboard', { replace: true })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const parsed = newPasswordSchema.safeParse(password)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Password is too weak.')
      return
    }
    if (user?.email && password === user.email) {
      setError('Password must not match your email address.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    const res = await updatePassword(password)
    if (res.error) {
      setError(res.error)
      setSubmitting(false)
      return
    }
    await activate()
  }

  if (loading) {
    return <div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">Loading invitation…</div>
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="surface rounded-2xl p-8 text-center">
          <h1 className="text-xl font-semibold text-foreground">Invalid or expired invite</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This invitation link is no longer valid. Ask your administrator to send a new one.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="surface rounded-2xl p-8">
        <h1 className="text-xl font-semibold text-foreground">Set your password</h1>
        <p className="mt-1 text-sm text-muted-foreground">Welcome. Create a password to activate your account.</p>
        <p className="mt-1 text-xs text-muted-foreground">At least 10 characters, with upper and lower case letters and a number.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground" htmlFor="password">New password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground" htmlFor="confirm">Confirm password</label>
            <input
              id="confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              autoComplete="new-password"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Activate account'}
          </button>
          {needsRetry && (
            <button
              type="button"
              onClick={() => void activate()}
              disabled={submitting}
              className="w-full rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground disabled:opacity-60"
            >
              {submitting ? 'Retrying…' : 'Retry activation'}
            </button>
          )}
        </form>
      </div>
    </div>
  )
}

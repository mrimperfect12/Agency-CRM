import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { newPasswordSchema } from '@/lib/validation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function ResetPasswordPage() {
  const { updatePassword, isConfigured, user } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    const parsed = newPasswordSchema.safeParse(password)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Password is too weak.')
      return
    }
    if (user?.email && password === user.email) {
      setError('Password must not match your email address.')
      return
    }
    setError(null)
    setLoading(true)
    const result = await updatePassword(password)
    setLoading(false)
    if (result.error) setError(result.error)
    else navigate('/login', { replace: true })
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4">
      <div className="surface w-full max-w-md rounded-2xl p-8">
        <h1 className="mb-4 text-2xl font-semibold text-foreground">Reset password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          <p className="text-xs text-muted-foreground">At least 10 characters, with upper and lower case letters and a number.</p>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading || !isConfigured}>
            {loading ? 'Updating…' : 'Update password'}
          </Button>
        </form>
      </div>
    </div>
  )
}

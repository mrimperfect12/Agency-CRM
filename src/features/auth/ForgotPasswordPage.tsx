import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function ForgotPasswordPage() {
  const { requestPasswordReset, isConfigured } = useAuth()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setLoading(true)
    const result = await requestPasswordReset(email)
    setLoading(false)
    if (result.error) setError(result.error)
    else setMessage('If the email exists, a reset link has been sent.')
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4">
      <div className="surface w-full max-w-md rounded-2xl p-8">
        <h1 className="mb-4 text-2xl font-semibold text-foreground">Forgot password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {message && <p className="text-sm text-muted-foreground">{message}</p>}
          <Button type="submit" className="w-full" disabled={loading || !isConfigured}>
            {loading ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
        <div className="mt-4 text-sm">
          <Link to="/login" className="text-primary hover:underline">Back to sign in</Link>
        </div>
      </div>
    </div>
  )
}

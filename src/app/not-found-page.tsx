import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="relative grid min-h-dvh place-items-center px-4">
      <div className="glass w-full max-w-md rounded-2xl p-8 text-center">
        <p className="text-5xl font-semibold tracking-tight text-primary">404</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          The page does not exist or was moved. Use the button to return to the dashboard.
        </p>
        <Button asChild className="mt-5">
          <Link to="/app/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  )
}

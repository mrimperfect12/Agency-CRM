import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AcceptInvitePage } from './AcceptInvitePage'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  updatePassword: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
}))

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    loading: false,
    user: { id: 'u1', email: 'invitee@test.local' },
    updatePassword: mocks.updatePassword,
  }),
}))

vi.mock('@/lib/supabase', () => ({
  requireSupabase: () => ({ rpc: mocks.rpc }),
}))

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('New password'), 'Str0ngPassw0rd')
  await user.type(screen.getByLabelText('Confirm password'), 'Str0ngPassw0rd')
  await user.click(screen.getByRole('button', { name: 'Activate account' }))
}

describe('AcceptInvitePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.updatePassword.mockResolvedValue({})
    mocks.rpc.mockResolvedValue({ data: null, error: null })
  })

  it('navigates to the dashboard when accept_invitation succeeds', async () => {
    const user = userEvent.setup()
    render(<AcceptInvitePage />)

    await fillForm(user)

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith('/app/dashboard', { replace: true })
    })
    expect(mocks.updatePassword).toHaveBeenCalledWith('Str0ngPassw0rd')
    expect(mocks.rpc).toHaveBeenCalledWith('accept_invitation')
  })

  it('shows the rpc error, stays on the page and allows a retry', async () => {
    const user = userEvent.setup()
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'STATUS_CHANGE_FORBIDDEN' } })
    render(<AcceptInvitePage />)

    await fillForm(user)

    expect(await screen.findByText('STATUS_CHANGE_FORBIDDEN')).toBeInTheDocument()
    expect(mocks.navigate).not.toHaveBeenCalled()
    const retry = screen.getByRole('button', { name: 'Retry activation' })
    expect(retry).toBeInTheDocument()

    mocks.rpc.mockResolvedValueOnce({ data: null, error: null })
    await user.click(retry)

    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith('/app/dashboard', { replace: true })
    })
    expect(mocks.rpc).toHaveBeenCalledTimes(2)
  })
})

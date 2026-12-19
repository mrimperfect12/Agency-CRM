import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Bell, Building2, Palette, RotateCcw, UserRound } from 'lucide-react'
import { CURRENT_USER, PREVIEW_ORG } from '@/config/site'
import {
  CURRENCIES,
  TIMEZONES,
  organizationSchema,
  profileSchema,
  type OrganizationFormValues,
  type ProfileFormValues,
} from '@/lib/validation'
import { useTheme, DEFAULT_FROST, MAX_FROST, type Accent, type ThemeMode } from '@/app/theme-provider'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FormField } from '@/components/shared/form-field'

const TABS = ['organization', 'profile', 'appearance', 'notifications'] as const
type SettingsTab = (typeof TABS)[number]

const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'indigo', label: 'Indigo', swatch: '#4c50d8' },
  { value: 'violet', label: 'Violet', swatch: '#6832d4' },
  { value: 'teal', label: 'Teal', swatch: '#0b6f68' },
  { value: 'rose', label: 'Rose', swatch: '#bd2a5c' },
]

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

const NOTIFICATION_DEFAULTS: Record<string, boolean> = {
  leads: true,
  tasks: true,
  invoices: true,
  meetings: false,
  digest: true,
}

function OrganizationTab() {
  const { register, handleSubmit, control, formState: { errors, isSubmitSuccessful } } = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: PREVIEW_ORG,
      email: 'hello@northstargrowth.co',
      currency: 'INR',
      timezone: 'UTC',
      invoicePrefix: 'INV',
      proposalPrefix: 'PROP',
    },
  })

  return (
    <form
      onSubmit={handleSubmit(() => toast.success('Organization settings saved for this preview. Nothing is sent to a server yet.'))}
      noValidate
      className="surface space-y-4 rounded-2xl p-4 sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold tracking-tight">Organization</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Details used on invoices, proposals, and the workspace. Preview only until Phase 3.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Organization name" htmlFor="org-name" error={errors.name?.message} required>
          <Input id="org-name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'org-name-error' : undefined} {...register('name')} />
        </FormField>
        <FormField label="Billing email" htmlFor="org-email" error={errors.email?.message} required>
          <Input id="org-email" type="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'org-email-error' : undefined} {...register('email')} />
        </FormField>
        <FormField label="Currency" htmlFor="org-currency" error={errors.currency?.message} required>
          <Controller control={control} name="currency" render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="org-currency"><SelectValue /></SelectTrigger>
              <SelectContent>{CURRENCIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
            </Select>
          )} />
        </FormField>
        <FormField label="Timezone" htmlFor="org-timezone" error={errors.timezone?.message} required>
          <Controller control={control} name="timezone" render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="org-timezone"><SelectValue /></SelectTrigger>
              <SelectContent>{TIMEZONES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
            </Select>
          )} />
        </FormField>
        <FormField label="Invoice prefix" htmlFor="org-invoicePrefix" error={errors.invoicePrefix?.message} required>
          <Input id="org-invoicePrefix" aria-invalid={Boolean(errors.invoicePrefix)} aria-describedby={errors.invoicePrefix ? 'org-invoicePrefix-error' : undefined} {...register('invoicePrefix')} />
        </FormField>
        <FormField label="Proposal prefix" htmlFor="org-proposalPrefix" error={errors.proposalPrefix?.message} required>
          <Input id="org-proposalPrefix" aria-invalid={Boolean(errors.proposalPrefix)} aria-describedby={errors.proposalPrefix ? 'org-proposalPrefix-error' : undefined} {...register('proposalPrefix')} />
        </FormField>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit">Save organization</Button>
        {isSubmitSuccessful && <span className="text-xs text-muted-foreground">Saved locally for this preview.</span>}
      </div>
    </form>
  )
}

function ProfileTab() {
  const { register, handleSubmit, formState: { errors } } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: CURRENT_USER.name,
      email: CURRENT_USER.email,
      jobTitle: 'Founder & Operations Lead',
      phone: '+1 (555) 014-2200',
    },
  })

  return (
    <form
      onSubmit={handleSubmit(() => toast.success('Profile saved for this preview. Account sign-in arrives in Phase 3.'))}
      noValidate
      className="surface space-y-4 rounded-2xl p-4 sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold tracking-tight">Profile</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Your name and contact details. Preview only until Phase 3.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name" htmlFor="profile-fullName" error={errors.fullName?.message} required>
          <Input id="profile-fullName" aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? 'profile-fullName-error' : undefined} {...register('fullName')} />
        </FormField>
        <FormField label="Email" htmlFor="profile-email" error={errors.email?.message} required>
          <Input id="profile-email" type="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'profile-email-error' : undefined} {...register('email')} />
        </FormField>
        <FormField label="Job title" htmlFor="profile-jobTitle" error={errors.jobTitle?.message}>
          <Input id="profile-jobTitle" aria-invalid={Boolean(errors.jobTitle)} {...register('jobTitle')} />
        </FormField>
        <FormField label="Phone" htmlFor="profile-phone" error={errors.phone?.message}>
          <Input id="profile-phone" type="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'profile-phone-error' : undefined} {...register('phone')} />
        </FormField>
      </div>
      <Button type="submit">Save profile</Button>
    </form>
  )
}

function AppearanceTab() {
  const { theme, setTheme, accent, setAccent, frost, setFrost, reduceTransparency, setReduceTransparency, resetAppearance } = useTheme()

  return (
    <div className="space-y-4">
      <section className="surface space-y-5 rounded-2xl p-4 sm:p-6">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Appearance</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Changes apply immediately and are saved in this browser.</p>
        </div>

        <div>
          <p id="theme-label" className="mb-2 text-sm font-medium">Theme</p>
          <div role="group" aria-labelledby="theme-label" className="grid max-w-sm grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                aria-pressed={theme === option.value}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  theme === option.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p id="accent-label" className="mb-2 text-sm font-medium">Accent color</p>
          <div role="group" aria-labelledby="accent-label" className="flex flex-wrap gap-2.5">
            {ACCENTS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setAccent(option.value)}
                aria-pressed={accent === option.value}
                aria-label={`${option.label} accent`}
                className={cn(
                  'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  accent === option.value ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="size-4 rounded-full" style={{ background: option.swatch }} aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-sm">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="frost-slider" className="text-sm font-medium">Glass frost intensity</label>
            <span className="text-xs tabular-nums text-muted-foreground">{frost}px</span>
          </div>
          <Slider
            id="frost-slider"
            value={[frost]}
            onValueChange={(value) => setFrost(value[0] ?? DEFAULT_FROST)}
            min={0}
            max={MAX_FROST}
            step={1}
            aria-label="Glass frost intensity"
          />
          <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
            <span>Clear</span>
            <span>Frosted</span>
          </div>
        </div>

        <div className="flex items-start justify-between gap-4 rounded-xl border border-border/60 px-3.5 py-3">
          <div>
            <label htmlFor="reduce-transparency" className="text-sm font-medium">Reduce transparency</label>
            <p className="mt-0.5 text-xs text-muted-foreground">Use solid surfaces behind text for maximum readability.</p>
          </div>
          <Switch id="reduce-transparency" checked={reduceTransparency} onCheckedChange={setReduceTransparency} />
        </div>

        <Button variant="outline" onClick={() => { resetAppearance(); toast.success('Appearance reset to defaults.') }}>
          <RotateCcw aria-hidden="true" />
          Reset appearance
        </Button>
      </section>
    </div>
  )
}

function NotificationsTab() {
  const [prefs, setPrefs] = useState<Record<string, boolean>>(NOTIFICATION_DEFAULTS)

  const rows = [
    { key: 'leads', label: 'New leads', description: 'When a new lead is added or assigned to you.' },
    { key: 'tasks', label: 'Task updates', description: 'When a task is assigned to you or becomes overdue.' },
    { key: 'invoices', label: 'Invoice payments', description: 'When a payment is recorded or an invoice becomes overdue.' },
    { key: 'meetings', label: 'Meeting reminders', description: 'A reminder 30 minutes before a scheduled meeting.' },
    { key: 'digest', label: 'Weekly summary', description: 'A Monday summary of pipeline, projects, and finance.' },
  ]

  return (
    <section className="surface space-y-4 rounded-2xl p-4 sm:p-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight">Notifications</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Choose which updates you receive. Email and push delivery arrive in a later phase.</p>
      </div>
      <ul className="divide-y divide-border/60">
        {rows.map((row) => (
          <li key={row.key} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
            <div>
              <label htmlFor={`notify-${row.key}`} className="text-sm font-medium">{row.label}</label>
              <p className="mt-0.5 text-xs text-muted-foreground">{row.description}</p>
            </div>
            <Switch
              id={`notify-${row.key}`}
              checked={prefs[row.key]}
              onCheckedChange={(checked) => setPrefs((current) => ({ ...current, [row.key]: checked }))}
            />
          </li>
        ))}
      </ul>
      <Button onClick={() => toast.success('Notification preferences saved for this preview.')}>Save preferences</Button>
    </section>
  )
}

export function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: SettingsTab = (TABS as readonly string[]).includes(raw ?? '') ? (raw as SettingsTab) : 'organization'

  useEffect(() => {
    document.title = 'Settings · Agency OS'
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Organization details, your profile, appearance, and notification preferences.</p>
      </div>

      <Tabs value={tab} onValueChange={(value) => { const next = new URLSearchParams(params); next.set('tab', value); setParams(next, { replace: true }) }}>
        <TabsList aria-label="Settings sections" className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="organization"><Building2 className="mr-1.5 size-4" aria-hidden="true" />Organization</TabsTrigger>
          <TabsTrigger value="profile"><UserRound className="mr-1.5 size-4" aria-hidden="true" />Profile</TabsTrigger>
          <TabsTrigger value="appearance"><Palette className="mr-1.5 size-4" aria-hidden="true" />Appearance</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="mr-1.5 size-4" aria-hidden="true" />Notifications</TabsTrigger>
        </TabsList>
        <TabsContent value="organization"><OrganizationTab /></TabsContent>
        <TabsContent value="profile"><ProfileTab /></TabsContent>
        <TabsContent value="appearance"><AppearanceTab /></TabsContent>
        <TabsContent value="notifications"><NotificationsTab /></TabsContent>
      </Tabs>
    </div>
  )
}

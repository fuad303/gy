'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Button, Input } from '@/design-system'
import { colors } from '@/design-system/tokens'
import { registerSchema, type RegisterInput } from '@/modules/auth/zod'

type Role = 'player' | 'club_owner'

export default function RegisterPage() {
  const tAuth = useTranslations('auth')
  const tNav = useTranslations('nav')
  const [role, setRole] = useState<Role>('player')

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'player',
    },
  })

  const handleSubmit = form.handleSubmit((data) => {
    console.log('Register submitted:', data)
  })

  const roles: { id: Role; label: string; sub: string }[] = [
    {
      id: 'player',
      label: tAuth('playerRole'),
      sub: tAuth('playerRoleSub'),
    },
    {
      id: 'club_owner',
      label: tAuth('clubOwnerRole'),
      sub: tAuth('clubOwnerRoleSub'),
    },
  ]

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-center justify-center py-12 px-6" style={{ backgroundColor: colors.surface }}>
      <div className="w-full max-w-[480px] border rounded-[4px] p-10 animate-card-in" style={{ backgroundColor: colors.white, borderColor: colors.border }}>
        <div className="font-display text-3xl font-bold flex items-center gap-2.5 mb-8">
          <span className="w-2.5 h-2.5 rotate-45 inline-block" style={{ backgroundColor: colors.accent }} />
          Maidan
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight">
          {tAuth('createAccount')}
        </h1>
        <p className="text-[15px] mt-1.5" style={{ color: colors.textMuted }}>
          {tAuth('chooseRole')}
        </p>

        <form onSubmit={handleSubmit}>
          {/* Role selector */}
          <div className="grid grid-cols-2 gap-3 mt-6">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRole(r.id)
                  form.setValue('role', r.id)
                }}
                className={`p-4 rounded-[4px] border-2 text-start transition-all`}
                style={{
                  borderColor: role === r.id ? colors.primary : colors.border,
                  backgroundColor: role === r.id ? 'rgba(13,27,42,0.04)' : 'transparent',
                }}
              >
                <div className="font-semibold text-[15px]">{r.label}</div>
                <div className="text-[12px] mt-1" style={{ color: colors.textMuted }}>{r.sub}</div>
              </button>
            ))}
          </div>

          {/* Fields */}
          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">
                {tAuth('fullName')}
              </label>
              <Input
                {...form.register('name')}
                placeholder="Ahmad Khan"
                error={form.formState.errors.name?.message}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">{tAuth('phoneLabel')}</label>
              <div className="flex border rounded-[4px] overflow-hidden focus-within:border-[#0D1B2A]" style={{ borderColor: colors.border }}>
                <span className="px-4 py-3 text-sm border-e" style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.textMuted }}>+93</span>
                <input
                  type="tel"
                  {...form.register('phone')}
                  placeholder="7XX XXX XXXX"
                  className="flex-1 px-4 py-3 text-[15px] outline-none font-[inherit]"
                />
              </div>
              {form.formState.errors.phone && (
                <p className="text-xs mt-1" style={{ color: colors.danger }}>
                  {form.formState.errors.phone.message}
                </p>
              )}
            </div>
            {role === 'club_owner' && (
              <div>
                <label className="block text-sm font-medium mb-1.5">
                  {tAuth('clubName')}
                </label>
                <Input
                  placeholder="Kabul Sports Complex"
                />
              </div>
            )}
          </div>

          <Button type="submit" className="mt-6 w-full">
            {tAuth('continueButton')}
          </Button>

          <p className="mt-5 text-center text-sm" style={{ color: colors.textMuted }}>
            {tAuth('alreadyHaveAccount')}{' '}
            <Link href="/auth/login" className="font-semibold border-b" style={{ color: colors.textPrimary, borderColor: colors.accent }}>
              {tNav('login')}
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}

// Made with Bob

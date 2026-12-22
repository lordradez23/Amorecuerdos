'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function SignUpPage() {
  const router = useRouter()
  const [form, setForm] = useState({ email: '', password: '', displayName: '', username: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function set(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(f => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (form.username.length < 3) {
      setError('Username must be at least 3 characters.')
      return
    }
    if (!/^[a-z0-9_]+$/.test(form.username)) {
      setError('Username can only contain lowercase letters, numbers and underscores.')
      return
    }

    setLoading(true)
    const supabase = createClient()

    // Check username uniqueness
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', form.username)
      .single()

    if (existing) {
      setError('That username is already taken.')
      setLoading(false)
      return
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
    })

    if (signUpError || !data.user) {
      setError(signUpError?.message ?? 'Sign up failed.')
      setLoading(false)
      return
    }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      username: form.username,
      display_name: form.displayName,
    })

    if (profileError) {
      setError(profileError.message)
      setLoading(false)
      return
    }

    router.push('/add-partner')
    router.refresh()
  }

  return (
    <div className="card">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor="displayName" className="font-nunito text-sm text-ink/70">Your name</label>
          <input
            id="displayName"
            type="text"
            required
            value={form.displayName}
            onChange={set('displayName')}
            className="input-field"
            placeholder="Ana"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="username" className="font-nunito text-sm text-ink/70">Username</label>
          <input
            id="username"
            type="text"
            required
            value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase() }))}
            className="input-field"
            placeholder="ana_m"
          />
          <span className="font-nunito text-xs text-ink/40">Lowercase, numbers and _ only</span>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="font-nunito text-sm text-ink/70">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={set('email')}
            className="input-field"
            placeholder="you@example.com"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="font-nunito text-sm text-ink/70">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={form.password}
            onChange={set('password')}
            className="input-field"
            placeholder="At least 8 characters"
          />
        </div>

        {error && (
          <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>
        )}

        <button type="submit" disabled={loading} className="btn-primary mt-1">
          {loading ? 'Creating account…' : 'Create account'}
        </button>

        <p className="font-nunito text-sm text-center text-ink/50">
          Already have an account?{' '}
          <Link href="/sign-in" className="text-plum hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  )
}

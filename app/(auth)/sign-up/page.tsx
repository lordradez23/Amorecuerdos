'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function SignUpPage() {
  const [form, setForm] = useState({ email: '', password: '', displayName: '', username: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)

  function set(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(f => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!form.displayName.trim()) {
      setError('Please enter your name.')
      return
    }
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

    // A database trigger checks the email is allowed and creates the profile and album
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: { username: form.username, display_name: form.displayName.trim() },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/sign-in`,
      },
    })

    if (signUpError) {
      // Supabase hides the trigger's own message behind this generic one
      setError(signUpError.message.startsWith('Database error')
        ? "Couldn't create the account. Either this email isn't on the album's list, or that username is taken."
        : signUpError.message)
      setLoading(false)
      return
    }

    // No session means Supabase wants the email address confirmed first
    if (!data.session) {
      setCheckEmail(true)
      return
    }

    window.location.replace('/')
  }

  if (checkEmail) {
    return (
      <div className="card text-center flex flex-col gap-4">
        <p className="font-newsreader text-xl text-ink">Check your inbox</p>
        <p className="font-nunito text-sm text-ink/60">
          We sent a link to <strong>{form.email}</strong>. Open it to confirm your email, then sign in.
        </p>
      </div>
    )
  }

  return (
    <div className="card">
      <h1 className="font-newsreader text-3xl text-ink text-center mb-6 tracking-tight">Create account</h1>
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

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    window.location.replace('/')
  }

  return (
    <div className="card">
      <h1 className="font-newsreader text-3xl text-ink text-center mb-6 tracking-tight">Sign in</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="font-nunito text-sm text-ink/70">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="input-field"
            placeholder="you@example.com"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="font-nunito text-sm text-ink/70">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="input-field"
            placeholder="••••••••"
          />
        </div>

        {error && (
          <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>
        )}

        <button type="submit" disabled={loading} className="btn-primary mt-1">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <div className="flex justify-between items-center pt-1">
          <Link href="/sign-up" className="font-nunito text-sm text-plum hover:underline">
            Create account
          </Link>
          <Link href="/reset-password" className="font-nunito text-sm text-ink/50 hover:text-plum hover:underline">
            Forgot password?
          </Link>
        </div>
      </form>
    </div>
  )
}

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/update-password`,
    })
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    setSent(true)
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="card text-center flex flex-col gap-4">
        <p className="font-newsreader text-xl text-ink">Check your inbox</p>
        <p className="font-nunito text-sm text-ink/60">
          We sent a reset link to <strong>{email}</strong>. It expires in 1 hour.
        </p>
        <Link href="/sign-in" className="btn-ghost text-center">Back to sign in</Link>
      </div>
    )
  }

  return (
    <div className="card">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <p className="font-newsreader text-xl text-ink">Reset your password</p>
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="font-nunito text-sm text-ink/70">Email</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="input-field"
            placeholder="you@example.com"
          />
        </div>
        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
        <Link href="/sign-in" className="font-nunito text-sm text-center text-ink/50 hover:text-plum">
          Back to sign in
        </Link>
      </form>
    </div>
  )
}

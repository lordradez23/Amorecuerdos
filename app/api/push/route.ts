import { createECDH } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { sendNotification } from 'web-push'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 30

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

// Browsers' own push services. Addresses come from people's devices, so don't
// let one point this server anywhere else.
const PUSH_HOSTS = ['fcm.googleapis.com', '.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com']

interface Job {
  title: string; body: string; url: string
  subscriptions: { endpoint: string; keys: { p256dh: string; auth: string } }[]
}

/** The public half of the key, which phones need to turn notifications on */
export async function GET() {
  const keys = vapidKeys()
  if (!keys) return NextResponse.json({ error: 'Notifications are not set up' }, { status: 503 })
  return NextResponse.json({ publicKey: keys.publicKey })
}

/**
 * Sends a job the database has prepared. Anyone may call this, because the
 * database does too, but a job's id can't be guessed and works only once.
 */
export async function POST(req: NextRequest) {
  const keys = vapidKeys()
  if (!keys) return NextResponse.json({ error: 'Notifications are not set up' }, { status: 503 })
  const { job: id } = await req.json().catch(() => ({}))
  if (typeof id !== 'string' || !UUID.test(id)) return NextResponse.json({ error: 'Missing job' }, { status: 400 })

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('take_push_job', { job: id })
  if (error) return NextResponse.json({ error: 'Could not read the job' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'No such job' }, { status: 404 })
  const job = data as unknown as Job

  const payload = JSON.stringify({ title: job.title, body: job.body, url: job.url })
  const results = await Promise.all(job.subscriptions.filter(s => isPushService(s.endpoint)).map(async s => {
    try {
      await sendNotification(s, payload, {
        vapidDetails: { subject: req.nextUrl.origin.replace(/^http:/, 'https:'), ...keys },
        TTL: 12 * 60 * 60,
        urgency: 'high', // otherwise a sleeping Android phone holds it back
        timeout: 10_000,
      })
      return true
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      // The app was removed from that phone, or notifications were blocked
      if (status === 404 || status === 410) await supabase.rpc('remove_push_subscription', { endpoint: s.endpoint })
      else console.error('Sending a notification failed', status ?? err)
      return false
    }
  }))
  return NextResponse.json({ sent: results.filter(Boolean).length })
}

function isPushService(endpoint: string) {
  const { protocol, hostname } = new URL(endpoint)
  return protocol === 'https:' && PUSH_HOSTS.some(h => (h.startsWith('.') ? hostname.endsWith(h) : hostname === h))
}

function vapidKeys() {
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!privateKey) return null
  const pair = createECDH('prime256v1')
  pair.setPrivateKey(Buffer.from(privateKey, 'base64url'))
  return { privateKey, publicKey: pair.getPublicKey().toString('base64url') }
}

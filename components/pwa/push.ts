import { createClient } from '@/lib/supabase/client'

export type PushState = 'unsupported' | 'blocked' | 'off' | 'on'

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function currentSubscription() {
  if (!supported()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && await currentSubscription() ? 'on' : 'off'
}

export async function turnOnPush(): Promise<PushState> {
  // First, while this still counts as part of the person's tap
  if (await Notification.requestPermission() !== 'granted') return pushState()

  const res = await fetch('/api/push')
  if (!res.ok) throw new Error('Notifications aren’t set up yet.')
  const { publicKey } = await res.json()

  await (await currentSubscription())?.unsubscribe() // it may belong to an older key
  const registration = await navigator.serviceWorker.ready
  await save(await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }))
  confirmPush().catch(() => {})
  return 'on'
}

export async function turnOffPush() {
  const subscription = await currentSubscription()
  if (!subscription) return
  await subscription.unsubscribe() // enough by itself to stop them on this phone
  await createClient().rpc('remove_push_subscription', { endpoint: subscription.endpoint })
}

/** Keeps the time zone, and who is using this phone, up to date */
export async function refreshPush() {
  const subscription = await currentSubscription()
  if (subscription) await save(subscription)
}

async function save(subscription: PushSubscription) {
  const { keys } = subscription.toJSON()
  const { error } = await createClient().rpc('save_push_subscription', {
    endpoint: subscription.endpoint,
    p256dh: keys!.p256dh,
    auth: keys!.auth,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  if (error) throw error
}

/** Tells the other person about new photos, if they want to know */
export async function notifyPartner(photoCount: number) {
  const { data: job } = await createClient().rpc('notify_partner', { photo_count: photoCount })
  if (job) await send(job)
}

/** Tells the other person about a note, if they want to know */
export async function notifyNote(noteId: string) {
  const { data: job } = await createClient().rpc('notify_note', { note_id: noteId })
  if (job) await send(job)
}

/** Tells the other person that a sealed letter is waiting */
export async function notifyLetter(letterId: string) {
  const { data: job } = await createClient().rpc('notify_letter', { letter_id: letterId })
  if (job) await send(job)
}

/** Shows straight away that notifications reach this phone */
async function confirmPush() {
  const { data: job } = await createClient().rpc('confirm_push')
  if (job) await send(job)
}

function send(job: string) {
  return fetch('/api/push', { method: 'POST', body: JSON.stringify({ job }), keepalive: true })
}

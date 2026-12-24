// Creates the key that signs notifications and stores it in Vercel, without
// showing it. Run once, then deploy. A new key would mean everyone has to turn
// notifications on again, so this refuses to replace an existing one.
import { createECDH } from 'crypto'
import { spawnSync } from 'child_process'

const pair = createECDH('prime256v1')
pair.generateKeys()
const key = pair.getPrivateKey().toString('base64url').padStart(43, 'A')

const { status } = spawnSync('vercel env add VAPID_PRIVATE_KEY production --sensitive', {
  input: key, shell: true, stdio: ['pipe', 'inherit', 'inherit'],
})
console.log(status === 0
  ? '\nDone. Notifications will work after the next deployment.'
  : '\nThe key was not saved. If it says the variable already exists, there is nothing to do.')
process.exit(status ?? 1)

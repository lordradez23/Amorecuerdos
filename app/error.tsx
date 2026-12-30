'use client'

/** Shown instead of an empty album when something couldn't be loaded */
export default function ErrorPage() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-newsreader text-3xl text-ink">This didn’t load</h1>
      <p className="font-nunito text-ink/70">Your memories are safe. Check your connection and try again.</p>
      <button onClick={() => window.location.reload()} className="btn-primary mt-2">Try again</button>
    </main>
  )
}

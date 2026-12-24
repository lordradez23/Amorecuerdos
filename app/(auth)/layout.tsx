import InstallButton from '@/components/pwa/InstallButton'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-page flex items-center justify-center p-4">
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 20% 50%, rgba(232,203,210,0.25) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(168,183,165,0.18) 0%, transparent 55%)',
        }}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-sm animate-fade-in">
        {children}
        <InstallButton className="mt-4 w-full h-11 rounded-lg border border-plum/30 font-nunito text-sm font-semibold text-plum hover:bg-plum/5 transition-colors" />
      </div>
    </main>
  )
}

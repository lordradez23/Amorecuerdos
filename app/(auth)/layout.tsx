export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-page flex items-center justify-center p-4">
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
      </div>
    </main>
  )
}

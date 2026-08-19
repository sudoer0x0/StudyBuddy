// Auth pages always use default black theme in light mode — no user theming
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="auth-scope">{children}</div>
}

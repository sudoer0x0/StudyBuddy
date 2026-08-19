import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'

export default async function RootResetPasswordConfirmPage() {
  const cookieStore = await cookies()
  const locale = cookieStore.get('sb-locale')?.value || 'en'
  redirect(`/${locale}/auth/update-password`)
}

import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'

export default async function AuthInviteRedirect() {
  const cookieStore = await cookies()
  const locale = cookieStore.get('sb-locale')?.value || 'en'
  redirect(`/${locale}/auth/invite`)
}

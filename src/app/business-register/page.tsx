import { redirect } from 'next/navigation'

export default function BusinessRegisterPage() {
  // New registrations are handled by email; existing checkout success URLs remain available.
  redirect('/pricing#business-profile')
}

function required(name: string): string {
  const value: unknown = import.meta.env[name]
  if (typeof value !== 'string' || value === '') {
    throw new Error(`${name} is not set. See frontend/.env.example.`)
  }
  return value
}

export const settings = {
  apiUrl: required('VITE_API_URL'),
  supabaseUrl: required('VITE_SUPABASE_URL'),
  supabasePublishableKey: required('VITE_SUPABASE_PUBLISHABLE_KEY'),
}

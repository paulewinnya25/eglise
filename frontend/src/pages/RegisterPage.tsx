import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

export function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  })
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await signUp({
        email: form.email.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      })
      navigate('/login')
    } catch {
      // toast
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(160deg, #0c1a2a 0%, #1f4e6b 55%, #2a6278 100%)',
        }}
      />
      <form onSubmit={onSubmit} className="animate-rise relative panel w-full max-w-md p-6 md:p-8">
        <p className="font-display text-xl text-[var(--gold)]">Ministère Abigail</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Créer un compte</h1>
        <p className="mt-1 text-sm text-[var(--sea)] opacity-80">Inscription membre</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Prénom</label>
            <input
              className="input"
              required
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Nom</label>
            <input
              className="input"
              required
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Mot de passe</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
        </div>

        <button type="submit" className="btn-primary mt-6 w-full" disabled={loading}>
          {loading ? 'Création…' : "S'inscrire"}
        </button>

        <p className="mt-4 text-center text-sm text-[var(--sea)]">
          Déjà inscrit ?{' '}
          <Link to="/login" className="font-medium text-[var(--navy)] underline-offset-2 hover:underline">
            Se connecter
          </Link>
        </p>
      </form>
    </div>
  )
}

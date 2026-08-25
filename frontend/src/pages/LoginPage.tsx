import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await signIn(email.trim(), password)
      navigate('/')
    } catch {
      // toast déjà affiché
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(135deg, #0c1a2a 0%, #14324f 45%, #1f4e6b 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(212,188,151,0.35), transparent 35%), radial-gradient(circle at 80% 10%, rgba(255,255,255,0.12), transparent 25%)',
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-10 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
        <div className="animate-rise mb-10 text-white lg:mb-0">
          <p className="font-display text-5xl font-semibold leading-none text-[var(--gold-soft)] md:text-6xl">
            Ministère Abigail
          </p>
          <p className="mt-4 max-w-md text-base text-white/70 md:text-lg">
            Espace d&apos;administration pour les membres, départements, événements et la trésorerie.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="animate-rise-delay panel mx-auto w-full max-w-md p-6 md:p-8"
        >
          <h1 className="font-display text-3xl font-semibold text-[var(--ink)]">Connexion</h1>
          <p className="mt-1 text-sm text-[var(--sea)] opacity-80">Accédez à votre espace sécurisé</p>

          <div className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
              />
            </div>
            <div>
              <label className="label" htmlFor="password">Mot de passe</label>
              <input
                id="password"
                className="input"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          <button type="submit" className="btn-primary mt-6 w-full" disabled={loading}>
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>

          <p className="mt-4 text-center text-sm text-[var(--sea)]">
            Pas encore de compte ?{' '}
            <Link to="/register" className="font-medium text-[var(--navy)] underline-offset-2 hover:underline">
              Créer un compte
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}

'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'

import {
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  Logo,
  SparkIcon,
} from '@/modules/shared/components/ui'
import { useLogin, useSession } from '@/modules/shared/hooks'
import { errorMessage } from '@/modules/shared/utils'

import { WatchCurve } from './watch-curve'

// Ruta interna a la que volver tras entrar; evita redirecciones a otros sitios
function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

// Cuenta de demostración que se muestra en la tarjeta de credenciales
const DEMO_EMAIL = 'admin@vigia.com'
const DEMO_PASSWORD = 'password123@'

// Pantalla de inicio de sesión con la ilustración de vigía y el formulario
export function LoginPage() {
  const router = useRouter()
  const next = safeNext(useSearchParams().get('next'))
  const { session, ready } = useSession()
  const loginMutation = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [copied, setCopied] = useState<'email' | 'password' | null>(null)

  useEffect(() => {
    if (ready && session) {
      router.replace(next)
    }
  }, [ready, session, next, router])

  // Vuelve a "Copiar" unos segundos después de copiar un dato
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  // Copia el dato al portapapeles; si el navegador lo bloquea, usa un respaldo
  const copy = async (field: 'email' | 'password', value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(field)
      return
    } catch {
      /* Sin API de portapapeles: probamos el respaldo */
    }

    try {
      const helper = document.createElement('textarea')
      helper.value = value
      helper.readOnly = true
      helper.style.position = 'fixed'
      helper.style.opacity = '0'
      document.body.append(helper)
      helper.select()
      const ok = document.execCommand('copy')
      helper.remove()
      if (ok) setCopied(field)
    } catch {
      /* Sin permiso de portapapeles: el valor sigue visible en la tarjeta */
    }
  }

  // Envía el formulario de ingreso
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    loginMutation.mutate({ email: email.trim(), password })
  }

  const error = loginMutation.isError ? errorMessage(loginMutation.error) : null

  return (
    <div className="login">
      <section className="login-hero" aria-hidden="true">
        <div className="login-brand">
          <Logo size={48} />
          <span>vigia</span>
        </div>
        <div className="login-story">
          <WatchCurve />
          <p className="login-claim">Sube un archivo de salud. Vigia lo convierte en alertas.</p>
          <p className="login-detail">
            Tableros, anomalías y pronósticos que se adaptan a cada dataset: dengue, anemia, egresos
            u otro.
          </p>
        </div>
      </section>

      <main className="login-panel">
        <form className="login-form" onSubmit={onSubmit} noValidate>
          <div className="login-mobile-brand">
            <Logo size={40} />
            <span>vigia</span>
          </div>
          <h1 className="login-title">Inicia sesión</h1>
          <p className="login-sub">Entra con la cuenta que te dio el administrador de Vigia.</p>

          <label className="login-field">
            <span>Correo</span>
            <input
              className="input"
              type="email"
              autoComplete="username"
              autoFocus
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="login-field">
            <span>Contraseña</span>
            <span className="login-password">
              <input
                className="input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="login-reveal"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={showPassword}
                title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </span>
          </label>

          {error && (
            <p role="alert" className="login-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary login-submit"
            disabled={loginMutation.isPending || !email || !password}
          >
            {loginMutation.isPending ? 'Entrando…' : 'Entrar'}
          </button>

          <p className="login-help">
            ¿No tienes cuenta o olvidaste la contraseña? Pídesela al administrador de Vigia.
          </p>
          <div className="login-credentials" role="group" aria-labelledby="login-credentials-title">
            <div className="login-credentials-head">
              <span className="login-credentials-icon" aria-hidden="true">
                <LockIcon />
              </span>
              <span className="login-credentials-heading">
                <span id="login-credentials-title" className="login-credentials-title">
                  Credenciales de prueba
                </span>
                <span className="login-credentials-sub">Acceso directo para explorar Vigia.</span>
              </span>
              <span className="login-credentials-badge">Demo</span>
            </div>

            <dl className="login-credentials-list">
              <div className="login-credentials-row">
                <dt>Correo</dt>
                <dd>{DEMO_EMAIL}</dd>
                <button
                  type="button"
                  className="login-credentials-copy"
                  data-copied={copied === 'email'}
                  aria-label={`Copiar el correo ${DEMO_EMAIL}`}
                  onClick={() => copy('email', DEMO_EMAIL)}
                >
                  {copied === 'email' ? <CheckIcon size={13} /> : <CopyIcon />}
                  {copied === 'email' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <div className="login-credentials-row">
                <dt>Clave</dt>
                <dd>{DEMO_PASSWORD}</dd>
                <button
                  type="button"
                  className="login-credentials-copy"
                  data-copied={copied === 'password'}
                  aria-label="Copiar la contraseña de prueba"
                  onClick={() => copy('password', DEMO_PASSWORD)}
                >
                  {copied === 'password' ? <CheckIcon size={13} /> : <CopyIcon />}
                  {copied === 'password' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </dl>

            <button
              type="button"
              className="login-credentials-fill"
              onClick={() => {
                setEmail(DEMO_EMAIL)
                setPassword(DEMO_PASSWORD)
                setShowPassword(true)
              }}
            >
              <SparkIcon />
              Usar estas credenciales
            </button>
          </div>
        </form>
      </main>
    </div>
  )
}

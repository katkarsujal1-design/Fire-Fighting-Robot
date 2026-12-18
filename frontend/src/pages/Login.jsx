import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useRef, useState } from 'react'
import { Brand, RobotStage } from '../components/Cinematic.jsx'
import { AnimatedHeading, useStagger } from '../components/Motion.jsx'
import { errorMessage, request } from '../services/api.js'

export function Login({ onLogin }) {
  const [registering, setRegistering] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  useStagger(panel, { replay: registering, interactive: true })

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const credentials = { username: form.get('username').trim(), password: form.get('password') }
    setMessage('')
    if (registering && credentials.password !== form.get('confirm-password')) {
      setMessage('Passwords do not match.')
      event.currentTarget.elements.namedItem('confirm-password').focus()
      return
    }
    setBusy(true)
    try {
      if (registering) {
        await request.post('/auth/register', { ...credentials, email: form.get('email') })
      }
      const { data } = await request.post('/auth/login', credentials)
      onLogin(data)
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <main className="login-page">
    <section className="login-visual cinema">
      <div className="login-brand-motion"><Brand /></div>
      <RobotStage scene="login" orbit priority />
      <p className="tech login-caption">FR–01 <span>/</span> Operator access</p>
    </section>
    <section ref={panel} className="login-panel" data-registering={registering} aria-labelledby="login-heading">
      <AnimatedHeading id="login-heading" text={registering ? 'Create account' : 'Sign in'} letters />
      <form key={registering ? 'register' : 'login'} className="login-form" onSubmit={submit}>
        <label data-enter><span className="tech">Username</span>
          <input name="username" required maxLength="32" autoComplete="username" autoCapitalize="none" spellCheck={false}
            minLength={registering ? 3 : undefined} />
        </label>
        {registering && <label data-enter><span className="tech">Email</span>
          <input name="email" type="email" required autoComplete="email" />
        </label>}
        <div className="login-field" data-enter>
          <label className="tech" htmlFor="account-password">Password</label>
          <div className="login-password">
            <input id="account-password" name="password" type={showPassword ? 'text' : 'password'}
              minLength={registering ? 12 : undefined} required
              autoComplete={registering ? 'new-password' : 'current-password'} />
            <button className="login-password-toggle" type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff key="hide" size={17} aria-hidden="true" /> : <Eye key="show" size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {registering && <label data-enter><span className="tech">Re-enter password</span>
          <input name="confirm-password" type="password" required autoComplete="new-password" />
        </label>}
        {message && <p className="notice" role="alert">{message}</p>}
        <button className="primary login-submit" data-enter disabled={busy} aria-busy={busy} type="submit">
          {busy ? 'Connecting…' : registering ? 'Create account' : 'Sign in'} {busy ? <span className="button-spinner" aria-hidden="true" /> : <ArrowRight size={17} />}
        </button>
      </form>
      <button className="text-button login-switch" disabled={busy} onClick={() => {
        setRegistering(!registering)
        setShowPassword(false)
        setMessage('')
      }}>
        {registering ? 'Return to sign in' : 'Create account'}
      </button>
    </section>
  </main>
}

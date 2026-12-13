import { Flame, LogIn } from 'lucide-react'
import { useState } from 'react'
import { errorMessage, request } from '../services/api.js'

export function Login({ onLogin }) {
  const [registering, setRegistering] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const credentials = { email: form.get('email'), password: form.get('password') }
    setBusy(true)
    setMessage('')
    try {
      if (registering) {
        await request.post('/auth/register', { ...credentials, username: form.get('username') }, {
          headers: { 'X-Bootstrap-Token': form.get('invite') }
        })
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
    <section className="panel login-panel">
      <Flame className="accent" size={36} />
      <h1>Fire Fighting Robot</h1>
      <p className="muted">{registering ? 'Create an invited account.' : 'Sign in to monitor your robot.'}</p>
      <form className="form" onSubmit={submit}>
        {registering && <label>Username<input name="username" minLength="3" maxLength="32" required autoComplete="username" /></label>}
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" minLength="12" required
          autoComplete={registering ? 'new-password' : 'current-password'} /></label>
        {registering && <label>Registration token<input name="invite" type="password" required autoComplete="off" /></label>}
        {message && <p className="notice" role="alert">{message}</p>}
        <button className="primary" disabled={busy} type="submit"><LogIn size={17} />
          {busy ? 'Connecting…' : registering ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <button className="text-button" disabled={busy} onClick={() => { setRegistering(!registering); setMessage('') }}>
        {registering ? 'Return to sign in' : 'Register with an invitation'}
      </button>
    </section>
  </main>
}

import { Plate } from '../Print';
import { Imprint } from '../Identity';
import { useState, type FormEvent } from 'react';
import { getSupabase } from '../api';

export function AuthPage() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const sb = await getSupabase();
      const r =
        mode === 'in'
          ? await sb.auth.signInWithPassword({ email, password })
          : await sb.auth.signUp({
              email,
              password,
              options: { data: { display_name: name }, emailRedirectTo: location.origin },
            });
      if (r.error)
        setMsg(
          r.error.code === 'invalid_credentials'
            ? 'Confira seu e-mail e sua senha.'
            : r.error.code === 'email_not_confirmed'
              ? 'Confirme o e-mail antes de entrar.'
              : r.error.code === 'weak_password'
                ? 'Escolha uma senha mais forte.'
                : 'Não foi possível continuar. Confira os dados e tente novamente.',
        );
      else if (mode === 'up' && !r.data.session) setMsg('Conta criada. Confirme pelo link enviado ao seu e-mail.');
    } catch {
      setMsg('Não foi possível conectar. Verifique sua conexão e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="center foyer">
      <div className="entrance">
        <figure>
          <Plate topic="entrada" large />
          <figcaption>Arquivo de Tingen</figcaption>
        </figure>
        <div>
          <Imprint />
          <form className="card auth" onSubmit={submit}>
            <h1>{mode === 'up' ? 'Criar conta' : 'Entrar na mesa'}</h1>
            <p className="muted">Abra suas campanhas ou use o convite do mestre.</p>
            {mode === 'up' && (
              <label>
                Nome de exibição
                <input
                  aria-label="Nome de exibição"
                  autoComplete="nickname"
                  maxLength={80}
                  pattern=".*\S.*"
                  placeholder="Nome de exibição"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
            )}
            <label>
              E-mail
              <input
                aria-label="E-mail"
                type="email"
                placeholder="voce@exemplo.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Senha
              <input
                aria-label="Senha"
                type="password"
                placeholder="Senha"
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'up' ? 8 : undefined}
              />
            </label>
            {mode === 'up' && <small>Use pelo menos 8 caracteres na senha. Seu nome será visível na mesa.</small>}
            <button disabled={busy}>{busy ? 'Aguarde…' : mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => {
                setMsg(null);
                setMode(mode === 'in' ? 'up' : 'in');
              }}
            >
              {mode === 'in' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
            </button>
            {msg && (
              <p role="status" className="notice">
                {msg}
              </p>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}

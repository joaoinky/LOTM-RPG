import { Plate, Icon } from '../Print';
import { Imprint } from '../Identity';
import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabase } from '../api';

interface CampaignRow {
  id: string;
  name: string;
  owner_id: string;
  invite_code: string;
}

export function CampaignsPage({ session }: { session: Session }) {
  const [rows, setRows] = useState<CampaignRow[]>([]);
  const [pilot, setPilot] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [failure, setFailure] = useState<{ form: 'create' | 'join'; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setMsg(null);
    const sb = await getSupabase();
    // Leitura direta protegida por RLS: só aparecem campanhas das quais o usuário participa.
    const { data, error } = await sb
      .from('campaigns')
      .select('id, name, owner_id, invite_code')
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) setMsg('Não foi possível carregar suas campanhas.');
    else setRows(data ?? []);
  }
  useEffect(() => void load(), []);

  async function submit(e: FormEvent, form: 'create' | 'join') {
    e.preventDefault();
    if (busy) return;
    setBusy(form);
    setFailure(null);
    try {
      const sb = await getSupabase();
      if (form === 'create') {
        const { data, error } = await sb
          .from('campaigns')
          .insert({ name: name.trim(), owner_id: session.user.id })
          .select('id')
          .single();
        if (error) throw error;
        location.hash = '#/c/' + data.id + (pilot ? '/painel/preparar' : '');
      } else {
        const { data, error } = await sb.rpc('join_campaign', { p_invite_code: code.trim().toLowerCase() });
        if (error) throw error;
        location.hash = '#/c/' + data;
      }
    } catch (error) {
      const reason = (error as { message?: string })?.message;
      const message =
        reason === 'invalid_invite'
          ? 'Código inválido. Confira o convite com o mestre.'
          : reason === 'access_revoked'
            ? 'Seu acesso foi revogado. Fale com o mestre.'
            : form === 'join'
              ? 'Não foi possível entrar. Confira a conexão e tente novamente.'
              : 'Não foi possível confirmar a criação. Confira a lista antes de tentar novamente.';
      setFailure({ form, message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="page library">
      <div className="sky">
        <Imprint />
        <header className="bar">
          <h1>Campanhas</h1>
          <button className="ghost" onClick={async () => (await getSupabase()).auth.signOut()}>
            Sair
          </button>
        </header>
      </div>
      {msg && (
        <p role="alert" className="error">
          {msg} <button onClick={load}>Tentar novamente</button>
        </p>
      )}
      <div className="shelves">
        <section className="collection">
          <Plate topic="campanhas" large />
          <h2>Suas mesas</h2>
          <ul className="list">
            {rows.map((c) => (
              <li key={c.id} className="cover">
                <Icon name={c.owner_id === session.user.id ? 'painel' : 'fichas'} />
                <a href={`#/c/${c.id}`}>{c.name}</a>
                <span className="muted">{c.owner_id === session.user.id ? 'mestre' : 'jogador'}</span>
              </li>
            ))}
            {loading && <li role="status">Carregando campanhas…</li>}
            {!loading && !msg && !rows.length && (
              <li className="muted">
                Vai jogar? Cole o código do mestre. Vai narrar? Crie uma campanha para receber o convite.
              </li>
            )}
          </ul>
        </section>
        <div className="grid2">
          <form className="card" onSubmit={(e) => submit(e, 'create')}>
            <h2>Nova campanha</h2>
            <label>
              Começar com
              <select value={pilot ? 'pilot' : 'blank'} onChange={(e) => setPilot(e.target.value === 'pilot')}>
                <option value="blank">Campanha em branco</option>
                <option value="pilot">O Turno das 00h13 · rascunho privado</option>
              </select>
            </label>
            <small>
              {pilot
                ? '40–50 min · Revise antes de publicar. '
                : 'Escreva no Painel do mestre ou recupere um backup. '}
              IA opcional no Guia básico da sala.
            </small>
            <label>
              Nome da campanha
              <input
                aria-label="Nome da campanha"
                placeholder="Nome (ex.: Tingen, 1349)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
              />
            </label>
            <button disabled={!!busy || !name.trim()}>
              {busy === 'create' ? 'Criando…' : 'Criar (você será o mestre)'}
            </button>
            {failure?.form === 'create' && (
              <p role="alert" className="error">
                {failure.message}
              </p>
            )}
          </form>
          <form className="card" onSubmit={(e) => submit(e, 'join')}>
            <h2>Entrar com convite</h2>
            <input
              aria-label="Código de convite"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Código de convite"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
            <button disabled={!!busy || !code.trim()}>{busy === 'join' ? 'Entrando…' : 'Entrar'}</button>
            {failure?.form === 'join' && (
              <p role="alert" className="error">
                {failure.message}
              </p>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}

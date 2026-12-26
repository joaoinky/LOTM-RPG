import {Plate, Icon} from '../Print';
import { useState } from 'react';
import type { AckMessage, ActionInput } from '../../shared/protocol';
import type { Character } from '../../shared/state';
import { api } from '../api';

// Apenas o formato cruza a compilação. Os dados vêm da rota autenticada do Worker.
type RecordCard = (typeof import('../../worker/artifacts.json'))[number];
type Act = (input: ActionInput) => Promise<AckMessage>;
type Props = { campaignId: string; chars: Character[]; act: Act };
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const missing = 'Não documentado nas fontes consultadas';
const labels = { effect: 'Poder', cost: 'Preço ou limite', containment: 'Contenção' };
const fields = ['effect', 'cost', 'containment'] as const;
const evidence = (a: RecordCard) =>
  a.status === 'example' ? 'Exemplo de numeração' : a.primary ? 'Menção localizada no romance' : 'Referência indireta';

export function Catalog({ campaignId, chars, act }: Props) {
  const [rows, setRows] = useState<RecordCard[]>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('');
  const [source, setSource] = useState('');
  const [id, setId] = useState('');
  async function open() {
    setLoading(true);
    setError(false);
    try {
      setRows(await api<RecordCard[]>('/api/campaigns/' + campaignId + '/artifacts'));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  const matches =
    rows?.filter(
      (a) =>
        (!grade || String(a.grade ?? '?') === grade || String(a.formerGrade) === grade) &&
        (!source || a.status === source) &&
        [a.name, a.code, ...a.aliases].some((s) => s && fold(s).includes(fold(query))),
    ) ?? [];
  const card = matches.find((a) => a.id === id);
  return (
    <section className={rows?"archive browsing":"archive vault"}>
      {!rows && <Plate topic="acervo" />}
      <div><h3><Icon name="lock"/>Acervo de Artefatos Selados</h3>
      {!rows ? (
        <>
          <p>Reservado ao mestre. Contém spoilers até o fim do Livro 1. Evite compartilhar esta tela.</p>
          <button type="button" disabled={loading} onClick={open}>
            {loading ? 'Consultando…' : 'Abrir acervo com spoilers'}
          </button>
          {error && <p role="alert">Não foi possível consultar o acervo. Confira a conexão e o acesso de mestre.</p>}
        </>
      ) : (
        <>
          <button
            className="ghost"
            onClick={() => {
              setRows(undefined);
              setId('');
              setQuery('');
              setGrade('');
              setSource('');
            }}
          >
            Fechar acervo
          </button>
          <p>
            Grau indica perigo, não raridade. Graus 0 e 1 podem ser o foco da investigação. Atribuir representa
            custódia, sem conceder uso seguro.
          </p>
          <div className="filters"><label>
            Buscar no acervo
            <input
              type="search"
              placeholder="Código, nome ou apelido"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setId('');
              }}
            />
          </label>
          <label>
            Grau do acervo
            <select
              value={grade}
              onChange={(e) => {
                setGrade(e.target.value);
                setId('');
              }}
            >
              <option value="">Todos os graus</option>
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  Grau {n}
                </option>
              ))}
              <option value="?">Grau incerto</option>
            </select>
          </label>
          <label>
            Fonte do registro
            <select
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setId('');
              }}
            >
              <option value="">Todas</option>
              <option value="mention">Menção localizada no romance</option>
              <option value="index">Referência indireta</option>
              <option value="example">Exemplo de numeração</option>
            </select>
          </label>
          </div><label>
            Registro do acervo ({matches.length})
            <select value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">{matches.length ? 'Escolha uma ficha' : 'Nenhum registro encontrado'}</option>
              {matches.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.code && a.code !== a.name ? a.code + ' · ' : ''}
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          {card && (
            <article key={card.id}>
              <h4>
                {card.name} · grau {card.grade ?? 'incerto'}
              </h4>
              {card.name === card.code && <p>Nome não documentado</p>}
              {!card.code && (
                <p className="guide">
                  Classificação candidata segundo o índice. Confirme o enquadramento no romance antes de tratar o grau
                  como canônico.
                </p>
              )}
              <p>
                {card.code ? 'Código ' + card.code : 'Código não documentado'}
                {card.formerGrade !== undefined ? ' · código anterior do grau ' + card.formerGrade : ''}
              </p>
              {card.aliases.length > 0 && <p>{card.aliases.join(' · ')}</p>}
              <p>
                <strong>{evidence(card)}</strong> · Livro 1, cap. {card.chapters.join(', ')}.
              </p>
              <p>
                Os resumos são provisórios. Uma menção não confirma todos os campos. Nomes em português são de trabalho.
              </p>
              {card.note && <p className="guide">{card.note}</p>}
              {card.primary && (
                <a href={card.primary.url} target="_blank" rel="noreferrer">
                  Romance · cap. {card.primary.chapter}
                </a>
              )}{' '}
              {card.index && (
                <a href={card.index} target="_blank" rel="noreferrer">
                  Índice de referências
                </a>
              )}
              <p>
                <strong>Descrição</strong> · {card.description ?? missing}
              </p>
              {fields.map((f) => (
                <p key={f}>
                  <strong>{labels[f]}</strong> · {card[f] ?? missing}
                </p>
              ))}
              <p className="guide">
                <strong>Adaptação da Mesa</strong> · {card.table}
              </p>
              {card.status !== 'example' &&
                (chars.length ? (
                  <Publish card={card} chars={chars} act={act} />
                ) : (
                  <p>Crie uma ficha para atribuir um exemplar.</p>
                ))}
            </article>
          )}
        </>
      )}
      </div>
    </section>
  );
}

function Publish({ card, chars, act }: { card: RecordCard; chars: Character[]; act: Act }) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [publicText, setPublicText] = useState({ effect: '', cost: '', containment: '' });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const character = chars.find((c) => c.id === target);
  return (
    <form
      className="case-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          !character ||
          busy ||
          !confirm('Publicar o nome e os três campos na ficha de ' + character.name + ' e no histórico de todos?')
        )
          return;
        setBusy(true);
        setFeedback('');
        try {
          const artifact = {
            effect: publicText.effect.trim() || 'Efeito não revelado',
            cost: publicText.cost.trim() || 'Preço desconhecido. Consulte o mestre antes de usar.',
            containment: publicText.containment.trim() || 'Contenção não revelada',
          };
          const ack = await act({
            kind: 'item.add',
            characterId: character.id,
            itemId: crypto.randomUUID(),
            name: name.trim(),
            quantity: 1,
            rarity: 'artifact',
            artifact,
          });
          if (ack.status === 'rejected') setFeedback(ack.message ?? 'Atribuição recusada.');
          else {
            setFeedback('Exemplar atribuído a ' + character.name + '.');
            setTarget('');
            setName('');
            setPublicText({ effect: '', cost: '', containment: '' });
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      <h4>Cartão público do exemplar</h4>
      <p>
        Revise o que todos vão ler. Campos vazios recebem texto neutro. Explique o risco antes de uma escolha
        irreversível.
      </p>
      <label>
        Destino do exemplar
        <select required value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Escolha a ficha</option>
          {chars.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nome público
        <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="button" className="ghost" onClick={() => setName(card.name)}>
        Usar nome do acervo
      </button>
      {fields.map((f) => (
        <div key={f}>
          <label>
            {labels[f]} no cartão público
            <textarea
              maxLength={600}
              value={publicText[f]}
              onChange={(e) => setPublicText({ ...publicText, [f]: e.target.value })}
            />
          </label>
          {card[f] && (
            <button type="button" className="ghost" onClick={() => setPublicText({ ...publicText, [f]: card[f] })}>
              Copiar {labels[f].toLowerCase()} para o cartão
            </button>
          )}
        </div>
      ))}
      <button disabled={busy || !name.trim() || !character}>Atribuir exemplar</button>
      <p role="status">{feedback}</p>
    </form>
  );
}

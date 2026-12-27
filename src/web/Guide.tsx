import { useEffect, useState } from 'react';
import { api } from './api';
import { Emblem, Icon, Plate } from './Print';
import { Etching, type Motif } from './Etching';

export const titles = {
  entrada: 'Entrada',
  campanhas: 'Campanhas',
  cena: 'Cena',
  dossie: 'Dossiê',
  fatos: 'Fatos',
  fichas: 'Fichas',
  faccoes: 'Facções',
  painel: 'Painel do mestre',
  acervo: 'Acervo',
};
export type Topic = keyof typeof titles;
type Step = [Motif, string, string];

const steps: Record<Topic, Step[]> = {
  entrada: [
    ['chave', 'Entre na mesa', 'Use seu e-mail e senha. Na primeira visita, escolha Cadastre-se.'],
    ['carta', 'Confira o e-mail', 'Se pedirem confirmação, abra o link recebido e volte para entrar.'],
    ['mesa', 'Escolha uma mesa', 'Abra uma campanha pelo nome ou use o código que o mestre enviou.'],
  ],
  campanhas: [
    [
      'convite',
      'Cheguei por convite',
      'Cole o código em Entrar com convite. Só o mestre precisa criar a campanha.',
    ],
    ['mesa', 'Vou mestrar', 'Comece em branco ou com O Turno das 00h13. Revise o roteiro privado no painel.'],
    ['selo', 'Já participei', 'Clique no nome da campanha. A indicação ao lado mostra seu papel.'],
  ],
  cena: [
    ['relogio', 'Veja a pressão', 'O mostrador vai de zero a quatro. Pergunte o que está prestes a acontecer.'],
    [
      'diario',
      'Escolha uma ação',
      'Abra “Como agir” e use seu ofício ou poder. Por exemplo, “Comparo as assinaturas”.',
    ],
    ['pena', 'Anote o resultado', 'Em Fatos, registre o que todos observaram. Leve sua explicação ao Dossiê.'],
  ],
  dossie: [
    ['dossie', 'Leia a origem', 'Na pista revelada, procure quem viu ou onde o grupo encontrou a prova.'],
    ['teoria', 'Proponha uma hipótese', '“A assinatura foi copiada?” Envie a ideia para o grupo discutir.'],
    ['olho', 'Teste sua ideia', 'Procure outra fonte. Um documento antigo pode confirmar ou mudar a leitura.'],
  ],
  fatos: [
    [
      'olho',
      'Separe observação de palpite',
      '“A fechadura está intacta” é um fato. Quem entrou ainda é uma pergunta.',
    ],
    ['pena', 'Compartilhe só o visível', 'Escreva no campo público e toque em Enviar. Todos na mesa poderão ler.'],
  ],
  fichas: [
    [
      'passos',
      'Cresça pelo ofício',
      'Com ou sem poção, distribua seis pontos. Em Formação, treine e demonstre a competência em outra situação.',
    ],
    [
      'fichas',
      'Encontre seu personagem',
      'Escolha o nome. Confira PV e sanidade. Só altere valores combinados com a mesa.',
    ],
    ['bolsa', 'Organize o inventário', 'Em Inventário, adicione um objeto. Usar ou consumir retira uma unidade.'],
    [
      'pocao',
      'Com poção · atuação e avanço',
      'Três marcas em sessões distintas, fórmula verificada, lote e rito se exigido. O mestre confirma.',
    ],
  ],
  faccoes: [
    ['carta', 'Leia o comunicado', 'Veja quem faz contato. Um rumor pode estar errado.'],
    ['balanca', 'Confira o preço', 'O que vocês perdem se aceitarem? Acesso à fórmula ainda exige verificação.'],
    [
      'troca',
      'Faça uma proposta',
      'Exemplo: “Entregamos a cópia e guardamos o original”. O mestre registra o desfecho.',
    ],
  ],
  painel: [
    [
      'pena',
      'Oficina do mestre',
      'No seletor, monte o roteiro ou ensaie sozinho. Improviso e Biblioteca guardam notas privadas. Encerre com um resumo ou revise o texto do Copiloto.',
    ],
    ['fichas', 'Crie a ficha', 'Em Personagem, escolha um jogador ou PNJ. Comece sem poção ou com um Caminho.'],
    ['nota', 'Proteja os bastidores', 'Guarde a solução em Notas secretas. Para publicar uma pista, vá ao Dossiê.'],
    [
      'convite',
      'Receba o grupo',
      'Confira Participantes. Para restaurar ou reatribuir fichas, abra Backup e controle.',
    ],
  ],
  acervo: [
    ['cofre', 'Abra em particular', 'O catálogo contém spoilers. Consulte longe da projeção da mesa.'],
    [
      'acervo',
      'Confira a fonte',
      'Busque por nome ou código. Grau indica perigo. Verifique quais detalhes têm confirmação.',
    ],
    [
      'bolsa',
      'Revise o cartão',
      'Escolha a ficha e escreva os detalhes públicos antes de atribuir. Inclua preço e contenção.',
    ],
  ],
};

const masterSteps: Partial<Record<Topic, Step[]>> = {
  cena: [
    ['convite', 'Reúna o grupo', 'Copie o convite da Cena. No Painel do mestre, abra Personagem e crie as fichas.'],
    ['relogio', 'Dê um prazo', 'No Dossiê, defina o que acontece quando a pressão chegar a quatro.'],
    [
      'olho',
      'Abra a investigação',
      'Descreva uma contradição. Pergunte qual detalhe o grupo quer examinar primeiro.',
    ],
  ],
  dossie: [
    ['nota', 'Escreva em privado', 'Em Pistas privadas, registre origem, título e texto da prova.'],
    [
      'olho',
      'Confira antes de revelar',
      'Ao revelar, o cartão inteiro entra no histórico do grupo. Deixe a solução nas notas.',
    ],
    ['relogio', 'Revise a pressão', 'Em Ritmo da mesa, ajuste o marcador pela consequência da escolha.'],
  ],
  faccoes: [
    [
      'faccoes',
      'Ative em segredo',
      'Escolha um modelo ou crie um grupo. Defina objetivo, vínculos e o primeiro movimento.',
    ],
    [
      'troca',
      'Ofereça uma escolha',
      'Selecione a facção ativa. Use um nome de cobertura e declare o custo no mural.',
    ],
    ['balanca', 'Feche o acordo', 'Leia as propostas, publique a consequência e reveja a pressão em particular.'],
  ],
};

export function HelpLink({ base }: { base: string }) {
  return (
    <a className="help-link" href={base + '/guia'}>
      <Icon name="guide" /> Guia básico
    </a>
  );
}

function Reference({ campaignId, kind }: { campaignId: string; kind: 'manual' | 'prompt' }) {
  const [body, setBody] = useState('');
  const [status, setStatus] = useState('Consultando…');
  const [part, setPart] = useState(0);
  useEffect(() => {
    let active = true;
    api<{ text: string }>('/api/campaigns/' + campaignId + '/' + kind)
      .then((result) => {
        if (active) {
          setBody(result.text);
          setStatus('');
        }
      })
      .catch(() => {
        if (active) setStatus('Não foi possível abrir. Confira sua conexão e acesso de mestre.');
      });
    return () => {
      active = false;
    };
  }, [campaignId, kind]);
  const chapters = body.split(/^## /m);
  return (
    <article className="reference">
      <h2>{kind === 'manual' ? 'Manual do mestre' : 'Prompt portátil'}</h2>
      {body &&
        (kind === 'prompt' ? (
          <>
            <p>
              Contém a solução do piloto. A cópia inclui apenas o guia do projeto, sem dados da campanha. Use um
              chat privado.
            </p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(body);
                  setStatus('Prompt copiado. Nada foi enviado.');
                } catch {
                  setStatus('Selecione o texto abaixo e copie manualmente.');
                }
              }}
            >
              Copiar prompt
            </button>
            <textarea aria-label="Texto do prompt" rows={12} readOnly value={body} />
          </>
        ) : (
          <>
            <label>
              Capítulo
              <select value={part} onChange={(e) => setPart(Number(e.target.value))}>
                {chapters.map((c, i) => (
                  <option key={i} value={i}>
                    {c.split('\n')[0]?.replace(/^# /, '')}
                  </option>
                ))}
              </select>
            </label>
            <div className="prose">
              {chapters[part]
                ?.split('\n')
                .filter((l) => l && !l.startsWith('<!--'))
                .slice(1)
                .map((line, i) => {
                  if (line.startsWith('### ')) return <h3 key={i}>{line.slice(4)}</h3>;
                  if (line.startsWith('#### ')) return <h4 key={i}>{line.slice(5)}</h4>;
                  return (
                    <p key={i}>
                      {line.split(/(\*\*.+?\*\*|\[[^\]]+\]\(https:\/\/[^)]+\))/).map((part, j) => {
                        if (part.startsWith('**')) return <strong key={j}>{part.slice(2, -2)}</strong>;
                        const link = /^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/.exec(part);
                        if (link) return <a key={j} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
                        return part;
                      })}
                    </p>
                  );
                })}
            </div>
          </>
        ))}
      <p role="status">{status}</p>
    </article>
  );
}

export function Guide({
  topic,
  base,
  master = false,
  campaignId,
  kind,
}: {
  topic: Topic;
  base: string;
  master?: boolean;
  campaignId?: string;
  kind?: string;
}) {
  const privateDoc = master && campaignId && (kind === 'manual' || kind === 'prompt');
  const list = (master && masterSteps[topic]) || steps[topic];
  return (
    <section className="quick" aria-label="Guia básico">
      <a className="return" href={privateDoc ? base + '/guia' : base}>
        ← {privateDoc ? 'Guia básico' : 'Voltar · ' + titles[topic]}
      </a>
      {privateDoc ? (
        <Reference campaignId={campaignId!} kind={kind as 'manual' | 'prompt'} key={kind} />
      ) : (
        <>
          <header>
            <Emblem name="guide" />
            <div>
              <small>Guia básico {campaignId && (master ? '· Mestre' : '· Jogador')}</small>
              <h1>{titles[topic]}</h1>
            </div>
            <Plate topic={topic === 'cena' ? 'campanhas' : topic} />
          </header>
          <ol>
            {list.map(([motif, title, copy], i) => (
              <li key={motif}>
                <Etching motif={motif} />
                <div>
                  <small>0{i + 1}</small>
                  <h2>{title}</h2>
                  <p>{copy}</p>
                </div>
              </li>
            ))}
          </ol>
          <a className="primary" href={base}>
            Voltar · {titles[topic]}
          </a>
          {master && (
            <aside>
              Reservado ao mestre · contém spoilers
              <a href={base + '/guia/manual'}>Manual do mestre</a>
              <a href={base + '/guia/prompt'}>Prompt portátil</a>
            </aside>
          )}
        </>
      )}
    </section>
  );
}

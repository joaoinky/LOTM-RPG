import type { Topic } from './Guide';

// A 20 px, silhuetas e espaços abertos preservam a leitura dos comandos.
const paths = {
  cena: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',
  dossie: 'M3 19V5h7l2 3h9v11ZM3 11h18',
  fichas: 'M4 21a8 7 0 0 1 16 0ZM16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  fatos: 'M5 3h10l4 4v14H5ZM14 3v5h5M9 12h6M9 16h4',
  faccoes: 'M12 2 20 5v7q0 5-8 10-8-5-8-10V5ZM8 9l4 6 4-6',
  painel: 'M4 17 17 4l3 3L7 20H4ZM14 7l3 3M12 20h9',
  acervo: 'M3 4h18v16H3ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 7v2m0 6v2m-5-5h2m6 0h2',
  guide: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4Q16 3 12 6v15',
  copy: 'M8 8h12v13H8ZM4 16V3h11',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  next: 'M3 12h18m-7-7 7 7-7 7',
  back: 'M21 12H3m7-7-7 7 7 7',
  eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  check: 'm4 12 5 5L20 6',
  risk: 'M12 3 2 20h20ZM12 9v4m0 3v.3',
  group: 'M2 20a7 6 0 0 1 14 0M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM17 4a4 4 0 0 1 0 7m0 3q5 0 5 6',
  box: 'M3 4h18v5H3ZM5 9v11h14V9m-9 4h4',
  send: 'M3 3l18 9-18 9 3-9ZM6 12h15',
  entrada: 'M5 21V4h14v17M14 12h1',
  campanhas: 'M4 5h11v15H4ZM9 2h10v14',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      className="glyph"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

const emblems = {
  cena: 'M39 13V8h-6V4h14v4h-6v5M68 42A28 28 0 1 1 12 42a28 28 0 1 1 56 0ZM63 42a23 23 0 1 1-46 0 23 23 0 1 1 46 0ZM40 20v5m0 34v5M18 42h5m34 0h5M40 28v14l12 8M18 22l-5-5m54 0-5 5',
  fichas:
    'M56 32c0-22-30-25-30-2l-4 9 6 2c1 8 3 10 9 8l-2 7-12 5m27-20q12-7 6-20-27-19-33 4 12-1 18 8l1 8q6 7 3 13l16 7M40 73a27 33 0 1 1 .01 0ZM40 77a31 37 0 1 1 .01 0ZM24 25q17-9 26 3m-22-8q17-8 25 3',
  dossie: 'M11 63V20h23l5 6h28v7M22 26V9h32l8 8v9M54 9v10h7M11 63l8-29h56l-8 29ZM23 40h19v8H21Zm24 17h14m-8-5h9',
  fatos:
    'M16 11h37l11 11v47H16ZM53 11v12h11M22 10V6h32M10 17v57h45M24 24h18M24 33h32M24 40h32M24 47h20M24 60q9-15 12-4t13-2l7 3',
  painel:
    'M18 57h28l6 11H12Zm3 0v-6h21v6M30 51Q46 13 70 6L62 24l-9 5h6l-9 11-13 3M36 39q4-18 19-23M15 72h51M45 30l2-9m3 4 3-8',
  faccoes:
    'M40 5Q28 16 12 14v23q2 21 28 36 26-15 28-36V14Q52 16 40 5ZM40 13Q27 21 18 20v18q4 18 22 28 18-10 22-28V20Q53 21 40 13ZM26 37l14 13 14-13-14-11ZM40 20v37M29 28l-3 9 9 18m16-27 3 9-9 18',
  acervo:
    'M8 14h64v51H8ZM14 20h52v39H14ZM55 40a15 15 0 1 1-30 0 15 15 0 1 1 30 0ZM45 40a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM40 25v10m0 10v10M25 40h10m10 0h10M8 26h9v6H8m0 15h9v6H8m9 12v5m46-5v5',
  guide:
    'M40 22Q26 10 6 14v45q18-3 34 7 16-10 34-7V14Q54 10 40 22v44M13 21q14-1 21 5m-21 3q14-1 21 5m-21 3q14-1 21 5m-21 3q14-1 21 5M46 26q7-6 21-5m-21 13q7-6 21-5m-21 13q7-6 21-5m-21 13q7-6 21-5',
};
export function Emblem({ name }: { name: keyof typeof emblems }) {
  return (
    <svg
      className="emblem"
      viewBox="0 0 80 80"
      width="64"
      height="64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={emblems[name]} />
      <path stroke="none" fill="var(--danger)" d="M71 3q0 8 7 8-7 0-7 8 0-8-7-8 7 0 7-8Z" />
    </svg>
  );
}

const plates: Record<Topic, string> = {
  entrada: 'tingencampanha',
  campanhas: 'tingencampanha',
  cena: 'tingen-estacao',
  dossie: 'dossie-evidencia',
  fichas: 'ficha-personagem',
  fatos: 'oficina-mestre',
  faccoes: 'faccoes',
  painel: 'oficina-mestre',
  acervo: 'acervo',
};
// Somente chaves públicas. Não derive URLs de roteiro, catálogos ou registros privados.
export function Plate({ topic, large = false }: { topic: Topic; large?: boolean }) {
  const file = '/gravuras/' + plates[topic];
  return (
    <img
      className="plate"
      alt=""
      width="1152"
      height="768"
      decoding="async"
      src={file + '-600.webp'}
      srcSet={file + '-600.webp 600w, ' + file + '.webp 1152w'}
      sizes={
        large ? '(max-width: 760px) 100vw, (max-width: 1280px) 60vw, 760px' : '(max-width: 480px) 100vw, 320px'
      }
      loading={large ? 'eager' : 'lazy'}
      onError={(e) => {
        e.currentTarget.hidden = true;
      }}
    />
  );
}

// O registro público representa uma observação transcrita, sem narrar um fato.
export function Ledger() {
  return (
    <svg
      className="ledger"
      viewBox="0 0 330 196"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 164h294m-284 5h214m12 0h36M48 175h121" opacity=".65" />
      <g transform="translate(0 8) rotate(-5 122 86)">
        <path d="M25 48Q83 28 130 52Q179 34 232 51l9 97q-52-11-106 5-56-16-115-7Z" fill="var(--panel)" />
        <path d="M34 41q56-16 96 11 46-24 92-10l11 98q-46-11-98 10-50-22-107-11Z" fill="var(--bg)" />
        <path d="M41 37q52-13 89 15l5 97q-57-24-100-15Z" />
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} opacity=".62" d={'M50 ' + (48 + i * 6) + 'q30-5 67 9m24-1q36-15 69-9'} />
        ))}
        <path d="M67 131v24l6-6 5 8 2-26" fill="var(--danger)" stroke="none" />
        <path
          d="M58 55q22-3 37 1m-36 5q25-3 51 5m46 10q17-9 32-9m-32 15q25-9 46-9m-46 15q19-6 30-6"
          strokeWidth="2.6"
        />
        <path d="M153 113q10-13 12-6t16-3q5 8 15 2m-40 16 37-8" stroke="var(--ivory)" />
      </g>
      <g transform="translate(13 -3)">
        <path
          d="M184 111Q220 29 305 8l-13 31-22 12 14-1q-12 16-32 19l11 2q-20 17-53 19Z"
          fill="var(--bg)"
          strokeWidth="2"
        />
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            d={'M' + (207 + 5 * i) + ' ' + (81 - i * 4) + 'l' + (5 + i / 3) + ' -16m-5 18 18 -5'}
            opacity=".65"
          />
        ))}
        <path d="M179 120q58-70 115-102" strokeWidth="3" />
        <path
          d="M239 155v-32l10-8-2-8h28l-2 8 10 8v32ZM250 114h22m-29 11h35m-35 24h35M250 125v24m22 0v-24"
          fill="var(--panel)"
        />
        <path d="m261 131 5 6-5 6-5-6Z" fill="var(--danger)" />
      </g>
    </svg>
  );
}

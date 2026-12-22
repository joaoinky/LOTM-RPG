// Matrizes vetoriais originais. O motivo central também identifica a etapa do guia.
const cuts = {
  chave:'M45 49a17 17 0 1 1 9-10L88 73v13H76V76H66V66ZM28 28l6-6 6 6-6 6Z',
  carta:'M14 30h72v46H14ZM14 30l36 28 36-28M14 76l27-26m45 26L59 50M50 12v12M40 16l3 8m17-8-3 8',
  mesa:'M16 37l34-18 34 18v28L50 83 16 65ZM16 37l34 18 34-18M50 55v28M37 30l26 14m-26 0 26-14',
  selo:'M50 12l9 13 16-1-1 16 12 10-12 10 1 16-16-1-9 13-9-13-16 1 1-16-12-10 12-10-1-16 16 1ZM35 50l11 11 20-24',
  cena:'M14 74h72M21 74V36h58v38M13 36l37-20 37 20M31 74V40m38 34V40M41 74V54a9 9 0 0 1 18 0v20M50 22v8',
  relogio:'M50 25a29 29 0 1 0 .1 0M50 26V14m-8 0h16m-8 23v17l15 6M26 54h3m42 0h3M50 75v3M27 33l-5-6m51 6 5-6',
  olho:'M10 50Q50 2 90 50 50 98 10 50ZM50 33a17 17 0 1 0 .1 0M50 42l6 8-6 8-6-8ZM50 22V10M30 27l-6-10m46 10 6-10',
  dossie:'M21 75V21h41v10M29 31h43v39H29ZM37 43h24m-24 9h12m-12 9h8M63 48a13 13 0 1 0 .1 0M73 71l12 13',
  teoria:'M19 62Q9 29 40 26q16-19 32 3 30 17 5 36H48L29 81l2-16ZM43 40q8-11 15-2 5 8-7 11v4m0 5v1',
  pena:'M19 77Q38 40 79 18 78 54 61 58l4-11-13 16-21 4ZM19 77l49-48M13 83h64',
  fatos:'M29 25h47v52H22q-10-2-6-14h45q-3 13 8 14M29 63V25Q16 21 19 37h10M38 37h27M38 46h20M38 55h14',
  fichas:'M23 79V32L50 15l27 17v47ZM50 31a11 11 0 1 0 .1 0M33 72q2-17 17-17t17 17M14 40v31m72-31v31',
  bolsa:'M18 40h64l5 36H13ZM14 40l14-14h44l14 14M40 26V15h20v11M17 51l27 9m39-9-27 9M44 52h12v14H44Z',
  pocao:'M41 15h18v9h-4v18q39 37-5 41-44-4-5-41V24h-4ZM32 57q10-6 18 0t18 0M42 67h1m11 6h1m-4-23v1',
  diario:'M50 34Q36 22 13 26v47q23-4 37 7 14-11 37-7V26Q64 22 50 34v46M22 39l18 4m-18 7 18 4m-18 7 12 3M59 54l6 7 13-19',
  faccoes:'M50 15l16 9v18l-16 9-16-9V24ZM34 42l16 9v18l-16 9-16-9V51ZM66 42l16 9v18l-16 9-16-9V51ZM50 29v6M34 57v6m32-6v6',
  troca:'M16 38q27-38 66 2l-3-15m3 15-16 1M84 62Q57 100 18 60l3 15m-3-15 16-1M50 36l11 14-11 14-11-14Z',
  balanca:'M50 15v61m-20 3h40M18 32l32-9 32 9M22 31 10 56h24ZM78 31 66 56h24ZM10 56q12 18 24 0m32 0q12 18 24 0',
  painel:'M18 77v-9q12-3 13-28V27q19 10 38 0v13q1 25 13 28v9ZM30 26 50 12l20 14M50 40v26M38 46l12 9 12-9M30 68h40',
  cofre:'M16 29h68v48H16ZM24 36h52v34H24ZM50 42a11 11 0 1 0 .1 0M50 38v30M35 53h30M20 77v6m60-6v6',
  acervo:'M50 12l26 21-7 33-19 17-19-17-7-33ZM50 12 38 37l12 46 12-46ZM24 33l14 4h24l14-4M15 78h13m44 0h13',
  convite:'M12 38l52-20 19 47-52 18ZM30 33l4 8m3 7 3 8m3 7 4 9M46 40l15-6m-11 14 18-7m-14 16 12-5',
  nota:'M23 43h54v34H23ZM34 43V30a16 16 0 0 1 32 0v13M50 52a4 4 0 1 0 .1 0M50 60v8',
  passos:'M14 76h20V59h20V42h20V25h12M16 49Q25 23 49 20L38 14m11 6-7 12',
};
export type Motif = keyof typeof cuts;

export function Etching({motif}:{motif:Motif}){
  return <svg aria-hidden="true" className="etch" viewBox="-9 -9 118 118" fill="none" stroke="currentColor">
    <circle cx="50" cy="50" r="47" strokeDasharray="59 14.83" opacity=".6"/>
    <circle cx="50" cy="50" r="51" strokeDasharray="1 5.675" opacity=".6"/>
    {[0,90,180,270].map(angle=><g key={angle} transform={'rotate('+angle+' 50 50)'}>
      <path fill="currentColor" stroke="none" d="M50-9Q49 2 33 6Q46 4 50 10Q54 4 67 6Q51 2 50-9"/>
      <path d="M12 18Q27 7 29 14T18 13M88 18Q73 7 71 14T82 13" opacity=".75"/>
    </g>)}
    <path d={cuts[motif]} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>;
}

export function Herald({motif}:{motif:string}){
  const image=motif==='painel'?'preparacao':motif==='fatos'?'conversa':motif;
  return <img aria-hidden="true" className="herald" width={512} height={512}
    src={'/selos/selo-'+image+'.webp'} alt="" decoding="async"/>;
}

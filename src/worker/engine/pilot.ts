import type {Plan,Clue} from '../../shared/state';

// Conteúdo original do manual. Só o Worker prepara os bastidores.
export function pilot(newId:()=>string):{plan:Plan;drafts:Clue[]}{
  return {plan:{
    revision:1,
    suspects:'Supervisor · teme perder o emprego. Colega do turno · quer proteger a família.',
    essentials:[
      {finding:'A aprendiz compareceu',routes:'Segunda via na guarita\nColega de turno\nLuva usada na oficina'},
      {finding:'A aprendiz ainda pode responder',routes:'Fita da oficina\nBatidas no saguão\nSinal da irmã'},
      {finding:'Houve encobrimento',routes:'Ordem rasurada\nDepoimento do supervisor\nCópia na redação'}
    ],
    scene:{
      place:'Tingen · Estação do bairro industrial',
      situation:'O ponteiro salta de 00h12 para 00h14. Uma aprendiz não voltou para casa.',
      known:'A irmã apresenta um bilhete carimbado. Segundo o relatório, a aprendiz faltou ao turno.',
      decision:'Quem vai verificar a entrada e quem acompanha o próximo salto?',
      risk:'Ao fechar o turno, o supervisor recolhe os registros. Restarão testemunhas.',
      next:'Conferir o livro da guarita, ouvir a fita na oficina ou vigiar o saguão.'
    },
    truth:'O relógio selado prendeu a aprendiz viva no minuto perdido. O supervisor ocultou a pane sem perceber quem ficou presa. A irmã reconhece o código de batidas.',
    route:'0–10 min · Leia a abertura. 10–25 · Revele cada cartão no Dossiê quando investigarem a fonte. A colega ou a luva com graxa também provam presença. Uma resposta ao sinal da irmã localiza a prisão. Uma cópia na redação confirma o encobrimento. Avise antes de avançar a pressão por demora.',
    ending:'25–40 · Desligar salva a aprendiz e apaga a fita. Anuncie o custo antes. Copiar a gravação ou reunir testemunhas protege a prova. Uma divinação para separar os mecanismos deixa um rastro. Ouça outras soluções. 40–50 · Quem guarda a prova? A redação troca acesso ao arquivo por um inventário. Registre uma consequência e um aprendizado.'
  },drafts:[
    {id:newId(),title:'Segunda via',origin:'Guarita',body:'O número do bilhete aparece no livro. A linha de 00h13 ficou em branco.'},
    {id:newId(),title:'Chamada',origin:'Oficina',body:'A fita repete o sinal da aprendiz sempre entre os mesmos dois cliques.'},
    {id:newId(),title:'Batidas',origin:'Saguão',body:'Três batidas soam dentro do mostrador a cada volta do ponteiro.'},
    {id:newId(),title:'Ordem rasurada',origin:'Redação',body:'O supervisor pediu a retirada do aviso de pane antes de assinar o relatório.'}
  ]};
}

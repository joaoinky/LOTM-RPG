

export function Seal() {
  return <svg className="seal" aria-hidden="true" viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeWidth="1.65">
    <circle cx="40" cy="40" r="32"/>
    <circle cx="40" cy="40" r="28" strokeDasharray="1 4.86" strokeWidth="3"/>
    <path d="M40 1v14M1 40h14m50 0h14M40 65v14M16 16l8 8m32 32 8 8M16 64l8-8m32-32 8-8"/>
    <circle cx="40" cy="34" r="13" stroke="none" fill="#c95345"/>
    <path d="m23 50 17-32 17 32-17 13z" fill="#14222a"/>
    <path d="M40 20v19m-3 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0M23 50l17 4 17-4"/>
  </svg>;
}

export function Imprint() {
  return <div className="imprint"><Seal/><div>Mesa LOTM<small>Arquivo de Tingen</small></div></div>;
}

export function Index({master, mural}:{master:boolean; mural:boolean}) {
  const links = [['case-file','Dossiê'],['roster','Fichas'],['record','Fatos']];
  if(mural) links.push(['factions','Facções']);
  if(master) links.push(['master','Painel do mestre'],['archive','Acervo']);
  return <nav className="index" aria-label="Seções da mesa">
    {links.map(([key,title])=><button key={key} type="button" onClick={()=>{
      const target=document.querySelector<HTMLElement>('.room-content .'+key);
      if(!target) return;
      target.tabIndex=-1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    }}>{title}</button>)}
    <button aria-label="Voltar ao início" onClick={()=>{document.querySelector<HTMLElement>('.bar a')?.focus();window.scrollTo(0,0)}}>↑</button>
  </nav>;
}

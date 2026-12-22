import { Guide, HelpLink } from './Guide';
import { Herald } from './Etching';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import { getSupabase } from './api';
import { AuthPage } from './pages/Auth';
import { CampaignsPage } from './pages/Campaigns';
import { RoomPage } from './pages/Room';
import './styles.css';
import './identity.css';
import './chapters.css';

function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const [,prefix,id,area='cena',view,kind] = hash.split('/');
  const campaignId = prefix==='c' && id && /^[0-9a-f-]{36}$/.test(id) ? id : null;
  return {hash,campaignId,area,view,kind};
}

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const route = useRoute();
  useEffect(()=>{
    if(session && route.campaignId) return;
    window.scrollTo(0,0);
    const title=document.querySelector<HTMLElement>('h1');
    if(title){title.tabIndex=-1; title.focus({preventScroll:true});}
  },[route.hash,session?.user.id]);

  useEffect(() => {
    let active = true;
    let unsub = () => {};
    getSupabase()
      .then(async (sb) => {
        const { data, error } = await sb.auth.getSession();
        if (!active) return;
        if (error) throw error;
        setSession(data.session);
        unsub = sb.auth.onAuthStateChange((_e, s) => setSession(s)).data.subscription.unsubscribe;
      })
      .catch((e) => { if (active) setError(String(e.message ?? e)); });
    return () => { active = false; unsub(); };
  }, []);

  if (error) return <main className="center"><section role="alert"><p className="error">{error}</p><button onClick={() => location.reload()}>Tentar novamente</button></section></main>;
  if (session === undefined) return <main className="center"><p>Carregando…</p></main>;
  if (session && route.campaignId) return <RoomPage key={route.campaignId+session.user.id}
    campaignId={route.campaignId} session={session} area={route.area} help={route.view==='guia'} kind={route.kind}/>;
  const topic=session?'campanhas':'entrada';
  const base=!session && route.campaignId ? '#/c/'+route.campaignId+'/'+route.area : '#';
  const help=route.hash==='#/guia'||(!session&&route.view==='guia'&&!!route.campaignId);
  return <>
    {help && <Guide topic={topic} base={base}/>}
    <div hidden={help} className={'gate '+topic}>
      <HelpLink base={base}/>
      <Herald motif={topic}/>
      {session?<CampaignsPage session={session}/>:<AuthPage/>}
    </div>
  </>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

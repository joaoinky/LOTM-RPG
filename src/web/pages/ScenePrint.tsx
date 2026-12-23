// Vinhetas vetoriais originais da Mesa. A legenda adjacente identifica a cena.
export function ScenePrint({art}:{art:string}){
  return <svg viewBox="0 0 360 128" aria-hidden="true" className="scene-print">
    <rect width="360" height="128" rx="8" fill="#0e2028"/>
    <circle cx="258" cy="43" r="26" fill="#ac4250"/>
    <g stroke="#4b646c" strokeWidth="1" fill="none">
      {[0,1,2,3,4,5].map(i=><path key={i} d={'M10 '+(82+i*6)+'q80 -10 173 0t167 -3'}/>)}
      <path d="M0 73L45 45V70L80 50V34H89V68L110 50V87M290 70V35L301 16L312 35V67L340 45V73H360"/>
      <circle cx="180" cy="65" r="59"/><circle cx="180" cy="65" r="54"/>
    </g>
    <g stroke="#ebca8a" strokeWidth="2" fill="#122833" strokeLinejoin="round">
      {art==='bridge' && <>
        <path d="M0 55H360V67H0ZM22 68V120Q75 24 128 120V68M128 120Q180 24 232 120V68M232 120Q284 24 338 120V68"/>
        {[42,134,226,318].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 54V36L-6 20H6L0 36M-8 19L0 12L8 19" fill="#fadfa4"/>)}
      </>}
      {art==='press' && <path d="M126 110V20H234V110H224V32H136V110ZM180 9V60M150 12H210M148 62H212V70H148ZM130 83H230V92H130ZM160 84L140 114H205L216 84ZM162 98H201M158 105H186"/>}
      {art==='mirror' && <>
        <ellipse cx="180" cy="60" rx="51" ry="53"/>
        {[152,180,208].map(x=><g transform={'translate('+x+' 0)'} key={x}><path d="M-14 80Q0 50 14 80ZM-13 48H13L7 40H-7Z"/><circle cy="56" r="8"/></g>)}
        <path d="M147 102L141 121M213 102L219 121M149 63L182 23M173 93L211 45"/>
      </>}
      {art==='bell' && <>
        <path d="M123 100Q145 94 145 60Q145 24 180 24Q215 24 215 60Q215 94 237 100ZM112 55Q94 70 112 85M248 55Q266 70 248 85"/>
        <circle cx="180" cy="17" r="7"/><circle cx="180" cy="108" r="8" fill="#ac4250"/>
        <path d="M155 82Q160 43 170 39"/>
      </>}
      {art==='moon' && <>
        <path d="M103 119V32L174 9L245 32V119H222V67H198V119H155V77Q155 48 126 68V119ZM99 34H252M175 43V105"/>
        {[0,1,2,3,4,5,6,7,8].map(i=><path key={i} d="M0 0Q-8 0 0 14Q8 0 0 0" transform={'translate('+(65+i*29)+' '+(37+(i*23)%61)+')'} fill="#ebca8a"/>)}
      </>}
      {art==='harbor' && <path d="M68 86H285L251 111H103ZM108 85V18L237 45H123V84ZM128 40L113 23M149 40L134 28M214 46V59M195 60H233V84H195ZM195 60L233 84M195 84L233 60M285 85L307 63"/>}
    </g>
  </svg>;
}

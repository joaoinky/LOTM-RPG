// Lampião de Tingen. A marca acompanha a assinatura ou o nome acessível do link.
function Seal() {
  return (
    <svg className="seal" aria-hidden="true" viewBox="0 0 96 96" fill="currentColor">
      <path d="M48 1 55 11 52 15 Q57 22 74 26 L80 31H16L22 26 Q39 22 44 15L41 11Z" />
      <path fillRule="evenodd" d="M19 35H77L67 73H29ZM28 40 35 68H61L68 40Z" />
      <path d="M48 41C49 49 52 52 60 54 52 56 49 59 48 67 47 59 44 56 36 54 44 52 47 49 48 41Z" />
      <path d="M28 77H68L73 82H60Q53 83 48 95 43 83 36 82H23Z" />
      <path d="M17 67Q-14 26 36 11C8 24 10 43 17 67ZM79 67Q110 26 60 11C88 24 86 43 79 67Z" />
    </svg>
  );
}

export function Imprint() {
  return (
    <div className="imprint">
      <Seal />
      <div>
        <span className="signature">
          <i>Mesa</i> L<span>O</span>T<span>M</span>
        </span>
        <small>Arquivo de Tingen</small>
      </div>
    </div>
  );
}

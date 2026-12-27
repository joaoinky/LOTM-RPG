/** Linhas em branco separam parágrafos. Quebras simples permanecem no texto. */
export function Prose({ text, scene = false }: { text: string; scene?: boolean }) {
  return (
    <div className="prose">
      {text.split(/\r?\n[ \t]*\r?\n+/).map((part, index) => {
        // Na abertura, só uma fala curta e já delimitada pelo autor recebe itálico.
        const speech = scene && /^“[^”\r\n]{1,100}”/u.exec(part)?.[0];
        return (
          <p key={index}>
            {speech ? <><i>{speech}</i>{part.slice(speech.length)}</> : part}
          </p>
        );
      })}
    </div>
  );
}

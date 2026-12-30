// Renders one chat answer with Streamdown (Vercel's streaming Markdown component).
// The page stays plain JavaScript: it calls mountAnswer(element) and then update(markdown, streaming).
import { createRoot } from 'react-dom/client';
import { Streamdown } from 'streamdown/core'; // core: raw HTML in an answer is shown as text, never rendered

const safe = u => /^https?:\/\//i.test(u || '');

// Links made from [record-id] citations carry a marker in their title: "cite", "web" plus the full title.
function A({ href, title, children }) {
  const [kind, ...rest] = String(title || '').split('|');
  const cite = kind === 'cite' || kind === 'web';
  if (!safe(href)) return <span>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className={cite ? (kind === 'web' ? 'cite web' : 'cite') : undefined}
      title={cite ? rest.join('|') : title || undefined}>{children}</a>
  );
}

// No images: an answer must not load anything from an address a model or a web page chose.
const Img = ({ alt }) => (alt ? <span>{alt}</span> : null);
const components = { a: A, img: Img };

export function mountAnswer(element) {
  element.classList.add('sd-answer');
  const root = createRoot(element);
  return {
    update(markdown, streaming) {
      root.render(
        <Streamdown components={components} linkSafety={{ enabled: false }} controls={false}
          mode={streaming ? 'streaming' : 'static'} isAnimating={streaming} animated={streaming}>
          {markdown}
        </Streamdown>
      );
    },
    unmount() { root.unmount(); },
  };
}

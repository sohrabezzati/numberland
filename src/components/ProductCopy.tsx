import { CheckIcon } from './Icons';

/**
 * AI-written product copy (Persian / English, picked by the server): a tagline, a detailed
 * description and benefit bullets. Renders nothing for fields that are empty.
 */
export function ProductCopy({ tagline, description, highlights }: { tagline?: string | null; description?: string | null; highlights?: string[] }) {
  if (!tagline && !description && !(highlights && highlights.length)) return null;
  return (
    <div class="cm-copy" dir="auto">
      {tagline && <p class="cm-copy-tagline">{tagline}</p>}
      {description && <p class="cm-copy-desc">{description}</p>}
      {highlights && highlights.length > 0 && (
        <ul class="cm-copy-points">
          {highlights.map((h) => (
            <li key={h}>
              <span class="cm-copy-check" aria-hidden="true">
                <CheckIcon size={12} />
              </span>
              <span>{h}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

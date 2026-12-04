/** The exact same title/body is used for publication confirmation and public reading. */
import type { PublicDefinition } from "./api";

export default function ArticleContent({
  title,
  text,
  definitions = [],
}: { title: string; text: string; definitions?: PublicDefinition[] }) {
  return (
    <article className="min-w-0 space-y-6">
      <h1 className="break-words text-2xl font-bold sm:text-3xl">{title}</h1>
      <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-8 sm:text-base">
        {text}
      </pre>
      {definitions.length > 0 && (
        <section aria-label="参照した用語" className="space-y-4 border-t pt-5">
          <h2 className="text-lg font-semibold">参照した用語</h2>
          <dl className="space-y-4">
            {definitions.map((definition) => (
              <div key={`${definition.alias}.${definition.name}`}>
                <dt className="font-semibold">
                  {definition.alias}.{definition.name}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    — {definition.resource_name}
                  </span>
                </dt>
                <dd className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                  {definition.text}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}

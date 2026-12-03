/** The exact same title/body is used for publication confirmation and public reading. */
export default function ArticleContent({
  title,
  text,
}: { title: string; text: string }) {
  return (
    <article className="min-w-0 space-y-6">
      <h1 className="break-words text-2xl font-bold sm:text-3xl">{title}</h1>
      <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-8 sm:text-base">
        {text}
      </pre>
    </article>
  );
}

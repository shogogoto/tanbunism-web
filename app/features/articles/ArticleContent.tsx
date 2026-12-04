/** The exact same title/body is used for publication confirmation and public reading. */
import Markdown from "react-markdown";
import { Link } from "react-router";
import remarkGfm from "remark-gfm";
import { Badge } from "~/shared/components/ui/badge";
import type { PublicDefinition, PublicImport } from "./api";
import { articleBody } from "./articlePresentation";

export default function ArticleContent({
  title,
  text,
  definitions = [],
  imports = [],
}: {
  title: string;
  text: string;
  definitions?: PublicDefinition[];
  imports?: PublicImport[];
}) {
  return (
    <article className="min-w-0 space-y-6">
      <h1 className="break-words text-2xl font-bold sm:text-3xl">{title}</h1>
      {imports.length > 0 && (
        <nav aria-label="参照リソース" className="flex flex-wrap gap-2">
          {imports.map((item) => (
            <Badge variant="outline" asChild key={item.alias}>
              <Link
                className="max-w-full whitespace-normal break-words"
                to={`/resource/${encodeURIComponent(item.resource_id)}`}
              >
                {item.alias}: {item.resource_name}
              </Link>
            </Badge>
          ))}
        </nav>
      )}
      <div className="min-w-0 break-words leading-relaxed [&_h1]:my-5 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:my-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:my-3 [&_h3]:text-lg [&_h3]:font-semibold [&_p]:my-3 [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-4 [&_code]:font-mono [&_img]:max-w-full [&_hr]:my-6 [&_th]:border [&_th]:p-2 [&_td]:border [&_td]:p-2">
        <Markdown
          skipHtml
          remarkPlugins={[remarkGfm]}
          components={{
            table: ({ children }) => (
              <div className="overflow-x-auto">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {articleBody(text)}
        </Markdown>
      </div>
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

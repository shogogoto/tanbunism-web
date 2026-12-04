import { useSearchParams } from "react-router";
import ArticleSearch from "~/features/articles/ArticleSearch";
import { useTouchNavigation } from "~/shared/hooks/useTouchNavigation";
import QuizSearch from "./QuizSearch";
import SearchOverview from "./SearchOverview";
import StandardSearch from "./StandardSearch";
import { type SearchType, searchTypes } from "./settings";

export default function UnifiedSearch() {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") as SearchType | null;
  const focused = type !== null && searchTypes.includes(type);
  const query = params.get("q") ?? "";
  const touchNavigation = useTouchNavigation((direction) => {
    if (!focused) return;
    const next =
      searchTypes[searchTypes.indexOf(type) + (direction === "left" ? 1 : -1)];
    if (!next) return;
    setParams((current) => {
      const updated = new URLSearchParams(current);
      updated.set("type", next);
      updated.delete("page");
      return updated;
    });
  });
  return (
    <div {...touchNavigation}>
      {!focused ? (
        <SearchOverview key={params.toString()} />
      ) : type === "quiz" ? (
        <QuizSearch key={query} query={query} />
      ) : type === "article" ? (
        <ArticleSearch key={query} query={query} />
      ) : (
        <StandardSearch />
      )}
    </div>
  );
}

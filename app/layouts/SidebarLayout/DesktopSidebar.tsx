import {
  Bell,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  FilePenLine,
  FileUp,
  Gamepad2,
  LayoutDashboard,
  Scissors,
  Search,
} from "lucide-react";
import { Link, NavLink } from "react-router";
import { useAuth } from "~/features/auth/AuthProvider";
import { AdventureBadge } from "~/features/game/AdventureBadge";
import { HotkeyHelpButton } from "~/features/hotkeys/GlobalHotkeys";
import { NotificationBadge } from "~/features/notifications/NotificationBadge";
import ThemeToggle from "~/shared/components/theme/ThemeToggle";
import { Button } from "~/shared/components/ui/button";
import { HistoryPanel } from "~/shared/history/HistoryPanel";
import UserNavi from "./UserNavi";
import { SiteLogo } from "./components/SiteLogo";

const publicLinks = [{ to: "/search", label: "検索", icon: Search }] as const;

type Props = {
  collapsed: boolean;
  onToggle: () => void;
};

export default function DesktopSidebar({ collapsed, onToggle }: Props) {
  const { user, isAuthenticated } = useAuth();
  const profilePath = user ? `/user/${user.username || user.uid}` : undefined;
  const links = isAuthenticated
    ? [
        { to: "/review", label: "復習", icon: BookOpen },
        { to: "/game", label: "ゲーム", icon: Gamepad2 },
        { to: "/bookmarks", label: "ブックマーク", icon: Bookmark },
        { to: "/clippings", label: "切り抜き", icon: Scissors },
        { to: "/articles", label: "Article", icon: FilePenLine },
        {
          to: "/dashboard",
          label: "ダッシュボード",
          icon: LayoutDashboard,
        },
        {
          to: "/notifications",
          label: "通知",
          icon: Bell,
        },
        {
          to: "/import",
          label: "インポート",
          icon: FileUp,
        },
        ...publicLinks,
        ...(profilePath
          ? [
              {
                to: profilePath,
                label: "プロフィール",
                icon: CircleUserRound,
              },
            ]
          : []),
      ]
    : [
        ...publicLinks,
        { to: "/articles/public", label: "公開記事", icon: FilePenLine },
      ];

  return (
    <aside
      className={`hidden shrink-0 border-r bg-background transition-[width] duration-200 md:flex md:flex-col ${
        collapsed ? "w-16" : "w-56"
      }`}
    >
      <div
        className={`border-b ${
          collapsed
            ? "flex h-20 flex-col justify-center gap-1 px-2"
            : "flex h-14 items-center justify-between px-3"
        }`}
      >
        <Link
          to={isAuthenticated ? "/about" : "/"}
          className={`flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${collapsed ? "justify-center" : ""}`}
          aria-label="Tanbun トップ"
        >
          <SiteLogo />
          {!collapsed && (
            <span className="truncate font-semibold">Tanbunism</span>
          )}
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={`shrink-0 ${collapsed ? "self-center" : ""}`}
          onClick={onToggle}
          aria-label={collapsed ? "サイドバーを開く" : "サイドバーを閉じる"}
        >
          {collapsed ? <ChevronRight /> : <ChevronLeft />}
        </Button>
      </div>

      <nav className="flex-1 space-y-1 p-2" aria-label="主要">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/dashboard" || to === "/review" || to === profilePath}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-accent font-medium text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              } ${collapsed ? "justify-center px-2" : ""}`
            }
          >
            <span className="relative shrink-0">
              <Icon className="size-5" />
              {to === "/game" && <AdventureBadge />}
              {to === "/notifications" && collapsed && (
                <NotificationBadge compact />
              )}
            </span>
            {!collapsed && <span className="truncate">{label}</span>}
            {to === "/notifications" && !collapsed && <NotificationBadge />}
          </NavLink>
        ))}
      </nav>

      <div
        className={`flex items-center border-t p-2 ${
          collapsed ? "flex-col gap-1" : "justify-between"
        }`}
      >
        <div className={collapsed ? "contents" : "flex items-center gap-1"}>
          <HistoryPanel />
          <ThemeToggle
            buttonClassName="inline-flex size-9 items-center justify-center hover:bg-accent"
            iconClassName="size-4"
          />
          <HotkeyHelpButton />
        </div>
        {isAuthenticated && <UserNavi user={user} side="right" />}
      </div>
    </aside>
  );
}

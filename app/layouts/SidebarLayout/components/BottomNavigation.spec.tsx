import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import BottomNavigation from "./BottomNavigation";

vi.mock("~/features/game/access", () => ({
  useAdventureAccess: () => ({ data: { available: true } }),
}));

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { uid: "user-1", username: "reader" },
}));

vi.mock("~/features/auth/AuthProvider", () => ({
  useAuth: () => auth,
}));

vi.mock("~/features/notifications/NotificationProvider", () => ({
  useNotifications: () => ({ unreadCount: 3 }),
}));

beforeEach(() => {
  auth.isAuthenticated = true;
});

it("ログイン中は個人用画面を含む主要導線を表示する", () => {
  render(
    <MemoryRouter initialEntries={["/quiz"]}>
      <BottomNavigation />
    </MemoryRouter>,
  );

  expect(screen.getByRole("link", { name: "ダッシュボード" })).toHaveAttribute(
    "href",
    "/dashboard",
  );
  expect(screen.getByRole("link", { name: "検索" })).toHaveAttribute(
    "href",
    "/search",
  );
  expect(screen.getByRole("link", { name: "Article" })).toHaveAttribute(
    "href",
    "/articles",
  );
  expect(screen.getByRole("link", { name: "復習" })).toHaveAttribute(
    "href",
    "/review",
  );
  expect(screen.getByRole("link", { name: "ゲーム" })).toHaveAttribute(
    "href",
    "/game",
  );
  expect(screen.getByRole("status", { name: "冒険可能" })).toBeVisible();
  expect(screen.getByRole("link", { name: "通知" })).toHaveAttribute(
    "href",
    "/notifications",
  );
  expect(screen.getByLabelText("未読3件")).toBeVisible();
  expect(screen.getByRole("link", { name: "プロフィール" })).toHaveAttribute(
    "href",
    "/user/reader",
  );
  expect(
    screen.queryByRole("link", { name: "ガイド" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "ドキュメント" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "ログイン" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "新規作成" }),
  ).not.toBeInTheDocument();
});

it("未ログインではダッシュボードを表示しない", () => {
  auth.isAuthenticated = false;

  render(
    <MemoryRouter initialEntries={["/search"]}>
      <BottomNavigation />
    </MemoryRouter>,
  );

  expect(
    screen.queryByRole("link", { name: "ダッシュボード" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "検索" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "復習" })).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Article" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("status", { name: "冒険可能" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "プロフィール" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "通知" })).not.toBeInTheDocument();
  const login = screen.getByRole("link", { name: "ログイン" });
  const register = screen.getByRole("link", { name: "新規作成" });
  expect(login).toHaveAttribute("href", "/login");
  expect(register).toHaveAttribute("href", "/register");
  expect(login).toHaveAttribute("title", "ログイン");
  expect(register.querySelector("svg")).toBeInTheDocument();
  expect(login).not.toHaveTextContent("ログイン");
});

import { describe, it, expect, vi, beforeEach } from "vitest";

// Capture the guard functions registered by the router module
const capturedBefore = vi.hoisted(() => ({
  fn: null as ((to: unknown) => unknown) | null,
}));
const capturedAfter = vi.hoisted(() => ({
  fn: null as ((to: unknown) => void) | null,
}));
const capturedScroll = vi.hoisted(() => ({
  fn: null as ((to: unknown, from: unknown, saved: unknown) => unknown) | null,
}));
const capturedRoutes = vi.hoisted(() => ({
  routes: null as unknown[] | null,
}));

const mockAuthState = vi.hoisted(() => ({
  isAuthenticated: false,
  init: vi.fn(),
}));

vi.mock("@/store/auth", () => ({
  useAuthStore: () => mockAuthState,
}));

vi.mock("vue-router", () => ({
  createRouter: vi.fn(
    (options: { scrollBehavior: unknown; routes: unknown[] }) => {
      capturedScroll.fn = options.scrollBehavior as (
        to: unknown,
        from: unknown,
        saved: unknown,
      ) => unknown;
      capturedRoutes.routes = options.routes;
      return {
        beforeEach: vi.fn((fn: (to: unknown) => unknown) => {
          capturedBefore.fn = fn;
        }),
        afterEach: vi.fn((fn: (to: unknown) => void) => {
          capturedAfter.fn = fn;
        }),
      };
    },
  ),
  createWebHistory: vi.fn(() => ({})),
}));

// Importing the module triggers createRouter + guard registration
import "@/router";

const makeRoute = (
  name: string,
  path = `/${name}`,
  fullPath = path,
  hash = "",
  meta: Record<string, unknown> = {},
) => ({ name, path, fullPath, hash, meta });

beforeEach(() => {
  mockAuthState.isAuthenticated = false;
  vi.clearAllMocks();
});

describe("beforeEach navigation guard", () => {
  it("calls auth.init() on every navigation", async () => {
    await capturedBefore.fn!(makeRoute("home", "/"));
    expect(mockAuthState.init).toHaveBeenCalledOnce();
  });

  it("allows unauthenticated access to home", async () => {
    const result = await capturedBefore.fn!(makeRoute("home", "/"));
    expect(result).toBeUndefined();
  });

  it("allows unauthenticated access to auth/login", async () => {
    const result = await capturedBefore.fn!(makeRoute("auth/login", "/login"));
    expect(result).toBeUndefined();
  });

  it("allows unauthenticated access to auth/register", async () => {
    const result = await capturedBefore.fn!(
      makeRoute("auth/register", "/register"),
    );
    expect(result).toBeUndefined();
  });

  it("allows unauthenticated access to auth/verify-email", async () => {
    const result = await capturedBefore.fn!(
      makeRoute("auth/verify-email", "/verify-email"),
    );
    expect(result).toBeUndefined();
  });

  it.each([
    ["auth/forgot-password", "/forgot-password"],
    ["auth/reset-password", "/reset-password"],
  ])("allows unauthenticated access to %s", async (name, path) => {
    const result = await capturedBefore.fn!(makeRoute(name, path));
    expect(result).toBeUndefined();
  });

  it("allows unauthenticated access to legal", async () => {
    const result = await capturedBefore.fn!(makeRoute("legal", "/legal"));
    expect(result).toBeUndefined();
  });

  it("allows unauthenticated access to 404", async () => {
    const result = await capturedBefore.fn!(makeRoute("404", "/not-found"));
    expect(result).toBeUndefined();
  });

  it("allows unauthenticated access to /help/* prefix routes", async () => {
    const result = await capturedBefore.fn!(
      makeRoute("help-page", "/help/overview"),
    );
    expect(result).toBeUndefined();
  });

  it("redirects unauthenticated user to login for protected routes", async () => {
    const route = makeRoute("userChallengeList", "/my/challenges");
    const result = await capturedBefore.fn!(route);
    expect(result).toEqual({
      name: "auth/login",
      query: { redirect: "/my/challenges" },
    });
  });

  it("redirects unauthenticated user to login for targets", async () => {
    const route = makeRoute("my-targets", "/my/targets");
    const result = await capturedBefore.fn!(route);
    expect(result).toEqual({
      name: "auth/login",
      query: { redirect: "/my/targets" },
    });
  });

  it("redirects authenticated user away from login to home", async () => {
    mockAuthState.isAuthenticated = true;
    const result = await capturedBefore.fn!(makeRoute("auth/login", "/login"));
    expect(result).toEqual({ path: "/" });
  });

  it("redirects authenticated user away from register to home", async () => {
    mockAuthState.isAuthenticated = true;
    const result = await capturedBefore.fn!(
      makeRoute("auth/register", "/register"),
    );
    expect(result).toEqual({ path: "/" });
  });

  it("allows authenticated user to navigate to protected routes", async () => {
    mockAuthState.isAuthenticated = true;
    const result = await capturedBefore.fn!(
      makeRoute("userChallengeList", "/my/challenges"),
    );
    expect(result).toBeUndefined();
  });

  it("allows authenticated user to access verify-email (not redirected)", async () => {
    mockAuthState.isAuthenticated = true;
    const result = await capturedBefore.fn!(
      makeRoute("auth/verify-email", "/verify-email"),
    );
    expect(result).toBeUndefined();
  });
});

describe("afterEach document.title guard", () => {
  it("sets document title from route meta.title", () => {
    capturedAfter.fn!(makeRoute("home", "/", "/", "", { title: "Accueil" }));
    expect(document.title).toBe("Accueil | GeoChallenge Tracker");
  });

  it("falls back to default title when no meta.title", () => {
    capturedAfter.fn!(makeRoute("home", "/", "/", "", {}));
    expect(document.title).toBe("GeoChallenge Tracker");
  });
});

describe("scrollBehavior", () => {
  it("restores saved scroll position", () => {
    const saved = { top: 200 };
    const result = capturedScroll.fn!({}, {}, saved);
    expect(result).toBe(saved);
  });

  it("scrolls to hash anchor when no saved position", () => {
    const result = capturedScroll.fn!({ hash: "#section-1" }, {}, null);
    expect(result).toEqual({ el: "#section-1" });
  });

  it("scrolls to top when no saved position and no hash", () => {
    const result = capturedScroll.fn!({ hash: "" }, {}, null);
    expect(result).toEqual({ top: 0 });
  });
});

describe("routes configuration", () => {
  it("registers /caches/zones-explorer resolving to the ZonesExplorer page", () => {
    const route = capturedRoutes.routes?.find(
      (r) => (r as { path?: string }).path === "/caches/zones-explorer",
    ) as { name?: string; component?: () => unknown } | undefined;

    expect(route).toBeDefined();
    expect(route?.name).toBe("caches/zones-explorer");
    expect(route?.component?.toString()).toContain("ZonesExplorer.vue");
  });
});

describe("authenticated user on public pages", () => {
  it.each([
    ["auth/login", "/login", { path: "/" }],
    ["auth/register", "/register", { path: "/" }],
    ["auth/reset-password", "/reset-password", undefined],
  ])("on %s returns %o", async (name, path, expected) => {
    mockAuthState.isAuthenticated = true;
    const result = await capturedBefore.fn!(makeRoute(name, path));
    expect(result).toEqual(expected);
  });
});

describe("unnamed routes", () => {
  it("are public under a public prefix", async () => {
    const route = { ...makeRoute("", "/help/start"), name: undefined };
    expect(await capturedBefore.fn!(route)).toBeUndefined();
  });

  it("redirect to login elsewhere when signed out", async () => {
    const route = { ...makeRoute("", "/somewhere"), name: undefined };
    expect(await capturedBefore.fn!(route)).toEqual({
      name: "auth/login",
      query: { redirect: "/somewhere" },
    });
  });
});

describe("route table", () => {
  type RouteRecord = {
    name: string;
    path: string;
    component: () => Promise<{ default: unknown }>;
  };
  const routes = () => capturedRoutes.routes as RouteRecord[];

  it("gives every route a unique name", () => {
    const names = routes().map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("lazy-loads a component module for every route", async () => {
    const loaded = await Promise.all(routes().map((r) => r.component()));
    for (const [i, mod] of loaded.entries()) {
      expect(mod.default, routes()[i].path).toBeTruthy();
    }
  }, 30_000);
});

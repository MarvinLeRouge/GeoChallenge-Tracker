import { describe, it, expect, vi, beforeEach } from "vitest";

const mockAddLayer = vi.hoisted(() => vi.fn());
const mockClearLayers = vi.hoisted(() => vi.fn());
const mockMarker = vi.hoisted(() => vi.fn((latlng: unknown) => ({ latlng })));
const mockBindPopup = vi.hoisted(() => vi.fn());
const mockClearDetails = vi.hoisted(() => vi.fn());
const mockToastError = vi.hoisted(() => vi.fn());

vi.mock("leaflet", () => {
  const cluster = { addLayer: mockAddLayer, clearLayers: mockClearLayers };
  return {
    default: {
      marker: mockMarker,
      markerClusterGroup: () => ({ addTo: () => cluster }),
    },
  };
});
vi.mock("leaflet.markercluster", () => ({}));
vi.mock("@/config/cache-icon", () => ({
  getIconFor: (c?: string) => `icon-${c}`,
}));
vi.mock("@/composables/useMapPopup", () => ({
  useMapPopup: () => ({
    bindPopupToMarker: mockBindPopup,
    clearDetailsCache: mockClearDetails,
  }),
}));
vi.mock("vue-sonner", () => ({ toast: { error: mockToastError } }));

import { useCacheSearch, type CachePage } from "@/composables/useCacheSearch";
import type { CacheCompact } from "@/types/caches";

const cache = (id: string, lat = 45, lon = 5) =>
  ({ _id: id, lat, lon, type: { code: "trad" } }) as unknown as CacheCompact;

function setup(...pages: (CachePage | Error)[]) {
  const fetchPage = vi.fn(async () => {
    const next = pages.shift();
    if (next instanceof Error) throw next;
    return next!;
  });
  const s = useCacheSearch(fetchPage);
  s.attachCluster({} as never);
  return { ...s, fetchPage };
}

beforeEach(() => vi.clearAllMocks());

describe("useCacheSearch", () => {
  it("loads pages in turn and stops when the last one is reached", async () => {
    const s = setup(
      { items: [cache("a")], page: 1, nb_pages: 2, total: 2 },
      { items: [cache("b")], page: 2, nb_pages: 2, total: 2 },
    );
    expect(s.hasMore.value).toBe(true);

    expect(await s.search()).toBe(true);
    expect(s.fetchPage).toHaveBeenLastCalledWith(1);
    expect(s.currentPage.value).toBe(2);
    expect(s.count.value).toBe(2);

    await s.search();
    expect(s.fetchPage).toHaveBeenLastCalledWith(2);
    expect(s.hasMore.value).toBe(false);
    expect(s.loading.value).toBe(false);
  });

  it("adds only new caches with finite coordinates, with icon and popup", async () => {
    const s = setup(
      { items: [cache("a"), cache("a"), cache(""), cache("c", NaN, 5)] },
      { items: [cache("a"), cache("d")] },
    );
    await s.search();
    await s.search();

    expect(mockMarker.mock.calls.map((c) => c[0])).toEqual([
      [45, 5],
      [45, 5],
    ]);
    expect(mockMarker).toHaveBeenCalledWith([45, 5], { icon: "icon-trad" });
    expect(mockBindPopup.mock.calls.map((c) => c[0])).toEqual(["a", "d"]);
    expect(mockAddLayer).toHaveBeenCalledTimes(2);
  });

  it("counts the items when total is missing, 0 when items are missing", async () => {
    const s = setup({ items: [cache("a"), cache("b")] }, {} as CachePage);
    await s.search();
    expect(s.count.value).toBe(2);
    expect(await s.search()).toBe(true);
    expect(s.count.value).toBe(0);
  });

  it("shows an error toast and resolves to false when the fetch fails", async () => {
    const s = setup(new Error("boom"));
    expect(await s.search()).toBe(false);
    expect(mockToastError).toHaveBeenCalledWith("Erreur de recherche", {
      description: "boom",
    });
    expect(s.count.value).toBeNull();
    expect(s.loading.value).toBe(false);
  });

  it("prefers the API error detail, and stringifies a non-Error rejection", async () => {
    const s = setup();
    s.fetchPage
      .mockRejectedValueOnce({ response: { data: { detail: "Bad bbox" } } })
      .mockRejectedValueOnce("offline");
    await s.search();
    await s.search();
    expect(mockToastError.mock.calls.map((c) => c[1].description)).toEqual([
      "Bad bbox",
      "offline",
    ]);
  });

  it("reset starts over from page 1 and forgets the caches already seen", async () => {
    const s = setup(
      { items: [cache("a")], page: 1, nb_pages: 1 },
      { items: [cache("a")], page: 1, nb_pages: 1 },
    );
    await s.search();
    expect(s.hasMore.value).toBe(false);

    s.reset();
    expect(mockClearLayers).toHaveBeenCalledOnce();
    expect(s.currentPage.value).toBe(1);
    expect(s.hasMore.value).toBe(true);
    await s.search();
    expect(s.fetchPage).toHaveBeenLastCalledWith(1);
    expect(mockAddLayer).toHaveBeenCalledTimes(2);
  });
});

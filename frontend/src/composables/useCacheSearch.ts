// src/composables/useCacheSearch.ts
import { ref, computed } from "vue";
import L from "leaflet";
import "leaflet.markercluster";
import { toast } from "vue-sonner";
import { getIconFor } from "@/config/cache-icon";
import { apiErrorMessage } from "@/utils/http";
import { useMapPopup } from "@/composables/useMapPopup";
import type { ApiListResponse, CacheCompact } from "@/types/caches";

export type CachePage = ApiListResponse<CacheCompact>;

/**
 * Paginated cache search shared by the bbox and radius pages: each `search()`
 * loads the next page and adds the caches not seen yet to the marker cluster.
 */
export function useCacheSearch(
  fetchPage: (page: number) => Promise<CachePage>,
) {
  const { bindPopupToMarker, clearDetailsCache } = useMapPopup();
  const loading = ref(false);
  const count = ref<number | null>(null);
  const currentPage = ref(1);
  const nbPages = ref(1);
  const hasMore = computed(() => currentPage.value <= nbPages.value);
  const seenIds = new Set<string>();
  let cluster: L.MarkerClusterGroup | null = null;

  function attachCluster(map: L.Map) {
    cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 15,
      maxClusterRadius: 60,
    }).addTo(map);
  }

  /** Start over from page 1 with an empty map, e.g. when the search area changes */
  function reset() {
    currentPage.value = 1;
    nbPages.value = 1;
    seenIds.clear();
    cluster?.clearLayers();
  }

  function updatePagination(data: CachePage) {
    if (data.page !== undefined) currentPage.value = data.page + 1;
    if (data.nb_pages !== undefined) nbPages.value = data.nb_pages;
  }

  function isNew(c: CacheCompact): boolean {
    if (!c._id || seenIds.has(c._id)) return false;
    seenIds.add(c._id);
    return true;
  }

  function addMarker(c: CacheCompact) {
    if (!isFinite(c.lat) || !isFinite(c.lon)) return;
    const marker = L.marker([c.lat, c.lon], { icon: getIconFor(c.type?.code) });
    bindPopupToMarker(c._id, marker);
    cluster!.addLayer(marker);
  }

  /** Load the next page; resolves to true on success, false after an error toast */
  async function search(): Promise<boolean> {
    loading.value = true;
    count.value = null;
    try {
      const data = await fetchPage(currentPage.value);
      updatePagination(data);
      if (!Array.isArray(data?.items)) {
        count.value = 0;
        return true;
      }
      data.items.filter(isNew).forEach(addMarker);
      count.value =
        typeof data.total === "number" ? data.total : data.items.length;
      return true;
    } catch (e: unknown) {
      const detail = apiErrorMessage(e);
      const msg = e instanceof Error ? e.message : String(e);
      toast.error("Erreur de recherche", { description: detail || msg });
      return false;
    } finally {
      loading.value = false;
    }
  }

  return {
    loading,
    count,
    currentPage,
    hasMore,
    attachCluster,
    reset,
    search,
    clearDetailsCache,
  };
}

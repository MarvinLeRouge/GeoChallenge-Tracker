<template>
  <div class="absolute inset-0">
    <div class="absolute inset-0 z-0">
      <MapBase
        ref="mapRef"
        @ready="onMapReady"
        @click="onMapClick"
        @pick="onMapPick"
        @center-changed="onCenterChanged"
      />
    </div>

    <div
      class="absolute left-2 right-2 bottom-2 z-40 flex flex-col gap-2 with-fab"
    >
      <div
        class="rounded-lg bg-white/95 border p-2 shadow-sm dark:bg-gray-900/95 dark:border-gray-700"
      >
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="border rounded-sm px-3 py-3 dark:border-gray-700 dark:hover:bg-gray-800"
            aria-label="Choisir sur la carte"
            title="Choisir sur la carte"
            @click="startPick"
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
              class="fill-current text-gray-900 dark:text-gray-100"
            >
              <path
                d="M11 2v3a1 1 0 002 0V2h-2zm0 17v3h2v-3a1 1 0 10-2 0zM2 11h3a1 1 0 100-2H2v2zm17 0h3v-2h-3a1 1 0 100 2z"
              />
              <circle
                cx="12"
                cy="12"
                r="3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </button>
          <input
            v-model.number="radiusKm"
            type="number"
            min="0.1"
            step="0.1"
            class="border rounded-sm px-2 py-1 w-20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
          />
          <span>km</span>
          <button
            type="button"
            class="relative border rounded-sm px-3 py-3 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition dark:border-gray-700 dark:hover:bg-gray-800"
            :disabled="isDisabled"
            :title="searchTitle"
            :aria-label="searchTitle"
            @click="search"
          >
            <!-- Icône principale -->
            <ArrowPathIcon
              v-if="loading"
              class="w-5 h-5 animate-spin"
              aria-hidden="true"
            />
            <NoSymbolIcon
              v-else-if="isDisabled"
              class="w-5 h-5"
              aria-hidden="true"
            />
            <MagnifyingGlassIcon v-else class="w-5 h-5" aria-hidden="true" />

            <!-- Badge d’état (facultatif) -->
            <span
              v-if="!loading && hasMore && currentPage > 1"
              class="absolute -right-1 -bottom-1 grid place-items-center w-4 h-4 bg-white border rounded-full dark:bg-gray-900 dark:border-gray-700"
              aria-hidden="true"
            >
              <PlusIcon class="w-3 h-3" />
            </span>
            <span
              v-else-if="!loading && !hasMore"
              class="absolute -right-1 -bottom-1 grid place-items-center w-4 h-4 bg-white border rounded-full dark:bg-gray-900 dark:border-gray-700"
              aria-hidden="true"
            >
              <CheckIcon class="w-3 h-3" />
            </span>
          </button>
        </div>
        <p
          v-if="picking"
          class="text-xs text-indigo-700 mt-1 dark:text-indigo-300"
        >
          Cliquez sur la carte pour choisir le centre…
        </p>
        <p v-if="center" class="text-xs text-gray-600 mt-1 dark:text-gray-400">
          Centre: {{ centerDM
          }}<span v-if="count !== null"> — {{ count }} cache(s)</span>
        </p>
        <p v-if="isTest" data-testid="current-center">
          <!-- Test e2e item, not on prod -->
          Centre : {{ currentMapCenter.coords }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import L from "leaflet";
import MapBase from "@/components/map/MapBase.vue";
import api from "@/api/http";
import type { CachePage } from "@/composables/useCacheSearch";
import { useCacheSearch } from "@/composables/useCacheSearch";
import {
  MagnifyingGlassIcon,
  NoSymbolIcon,
  ArrowPathIcon,
  PlusIcon,
  CheckIcon,
} from "@heroicons/vue/24/solid";

let map: L.Map | null = null;
let circle: L.Circle | null = null;

const center = ref<{ lat: number; lng: number } | null>(null);
const radiusKm = ref(10);
const picking = ref(false);
const mapRef = ref<InstanceType<typeof MapBase> | null>(null);
const currentMapCenter = ref({ coords: "" });
const {
  loading,
  count,
  currentPage,
  hasMore,
  attachCluster,
  reset,
  search: loadNextPage,
  clearDetailsCache,
} = useCacheSearch(async (page) => {
  const { lat, lng } = center.value!;
  const { data } = await api.get<CachePage>("/caches/within-radius", {
    params: { page, lat, lon: lng, radius_km: radiusKm.value },
  });
  return data;
});

const isDisabled = computed(
  () => loading.value || !center.value || !radiusKm.value || !hasMore.value,
);

const searchTitle = computed(() => {
  if (loading.value) return "Chargement…";
  if (!center.value || !radiusKm.value) return "Choisir un centre et un rayon";
  if (!hasMore.value) return "Fin de liste";
  return currentPage.value > 1 ? "Charger la suite" : "Rechercher";
});

function startPick() {
  const inst = mapRef.value;
  if (typeof inst?.enablePick === "function") {
    inst.enablePick(); // active le mode pick côté MapBase (curseur/réticule)
    picking.value = true; // on garde ta logique existante pour onMapClick
  }
}

function onMapPick(p: { lat: number; lng: number }) {
  picking.value = false; // on sort du mode sélection
  setCenter(L.latLng(p.lat, p.lng)); // réutilise ta logique existante
}

function onMapReady(m: L.Map) {
  map = m;
  attachCluster(map);
}
function onMapClick(e: L.LeafletMouseEvent) {
  if (!picking.value) return;
  picking.value = false;
  setCenter(e.latlng);
}
function onCenterChanged(payload: {
  lat: number;
  lng: number;
  coords: string;
}) {
  // payload.coords contient "N43 06.628 E5 56.557"
  currentMapCenter.value = payload;
}

function setCenter(latlng: L.LatLng) {
  // new center: start over from page 1 with an empty map
  reset();
  clearDetailsCache();
  center.value = { lat: latlng.lat, lng: latlng.lng };
  drawCircle();
}
function drawCircle() {
  if (!map || !center.value) return;
  circle?.remove();
  circle = L.circle(center.value, {
    radius: radiusKm.value * 1000,
    color: "#2563eb",
  }).addTo(map);
}
watch(radiusKm, () => {
  // new radius: start over from page 1 with an empty map
  reset();
  drawCircle();
});

async function search() {
  if (!center.value) return;
  if (await loadNextPage()) drawCircle();
}

function formatDM(value: number, isLat: boolean): string {
  const hemi = isLat ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const min = (abs - deg) * 60;
  // lat: 2 chiffres, lon: 3 chiffres (padding)
  const pad = (n: number, w: number) => n.toString().padStart(w, "0");
  const degStr = pad(deg, isLat ? 2 : 3);
  // mm.xyz' → 3 décimales
  const minStr = min.toFixed(3).padStart(6, "0"); // ex: "05.123"
  return `${hemi} ${degStr}° ${minStr}'`;
}

const centerDM = computed(() => {
  if (!center.value) return "";
  return `${formatDM(center.value.lat, true)} ${formatDM(center.value.lng, false)}`;
});

// Test item for e2e test, not  on prod
const isTest = import.meta.env.MODE === "test";
</script>

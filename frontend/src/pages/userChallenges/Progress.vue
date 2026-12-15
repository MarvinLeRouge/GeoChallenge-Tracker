<!-- src/pages/userChallenges/Progress.vue -->
<template>
  <div class="p-4 space-y-4">
    <button
      class="inline-flex items-center gap-2 text-sm"
      data-testid="back"
      @click="goBack"
    >
      <ArrowLeftIcon class="w-5 h-5" aria-hidden="true" /> Retour
    </button>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-semibold text-lg">Progression</h1>
      <button
        class="inline-flex items-center gap-2 px-3 py-2 rounded-sm border bg-white text-sm hover:bg-gray-50 disabled:opacity-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
        data-testid="evaluate"
        :disabled="evaluating || loading"
        :aria-busy="evaluating"
        @click="onEvaluate"
      >
        <ArrowPathIcon
          class="w-4 h-4"
          :class="{ 'animate-spin': evaluating }"
          aria-hidden="true"
        />
        Évaluer maintenant
      </button>
    </div>
    <p role="status" class="sr-only">
      {{ evaluating ? "Évaluation en cours…" : "" }}
    </p>

    <!-- Chargement initial -->
    <div
      v-if="loading && !latest"
      class="space-y-3"
      aria-busy="true"
      aria-live="polite"
    >
      <span class="sr-only">Chargement…</span>
      <div
        v-for="n in 3"
        :key="n"
        class="h-16 rounded-lg bg-gray-200 animate-pulse dark:bg-gray-700"
        aria-hidden="true"
      />
    </div>

    <!-- Erreur -->
    <div
      v-else-if="error"
      class="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      <p>{{ error }}</p>
      <button class="mt-2 underline" data-testid="retry" @click="fetch">
        Réessayer
      </button>
    </div>

    <!-- Aucune évaluation -->
    <div
      v-else-if="!latest"
      class="rounded-lg border bg-white p-6 text-center shadow-xs dark:bg-gray-800 dark:border-gray-700"
    >
      <p class="font-medium">Aucune évaluation</p>
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Lancez une évaluation pour suivre la progression de ce challenge.
      </p>
    </div>

    <template v-else>
      <!-- Progression globale -->
      <section
        class="rounded-lg border bg-white p-4 shadow-xs space-y-1 dark:bg-gray-800 dark:border-gray-700"
        aria-labelledby="progress-global"
      >
        <h2 id="progress-global" class="font-semibold">Progression globale</h2>
        <div
          class="flex justify-between text-xs text-gray-500 dark:text-gray-400"
        >
          <span
            >{{ latest.aggregate.tasks_done }}/{{
              latest.aggregate.tasks_total
            }}
            tâches</span
          >
          <span>{{ Math.round(latest.aggregate.percent) }}%</span>
        </div>
        <div
          class="w-full bg-gray-200 rounded-sm h-2 overflow-hidden dark:bg-gray-700"
          role="progressbar"
          aria-labelledby="progress-global"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(latest.aggregate.percent)"
        >
          <div class="h-full" :style="progressBarStyle" />
        </div>
        <p class="text-xs text-gray-400 dark:text-gray-500">
          Dernière évaluation : {{ formatDateTime(latest.checked_at) }}
        </p>
      </section>

      <!-- Évolution -->
      <section
        class="rounded-lg border bg-white p-4 shadow-xs dark:bg-gray-800 dark:border-gray-700"
        aria-labelledby="progress-chart"
      >
        <h2 id="progress-chart" class="font-semibold mb-2">
          Évolution du taux de complétion
        </h2>
        <!-- decorative: screen readers get the same points from the table below -->
        <svg
          :viewBox="`0 0 ${CHART.width} ${CHART.height}`"
          class="w-full h-auto text-blue-600 dark:text-blue-400"
          aria-hidden="true"
          focusable="false"
          data-testid="chart"
        >
          <g class="text-gray-300 dark:text-gray-600" stroke="currentColor">
            <line
              v-for="y in Y_TICKS"
              :key="y"
              :x1="CHART.left"
              :x2="CHART.width - CHART.pad"
              :y1="yOf(y)"
              :y2="yOf(y)"
              stroke-dasharray="2 2"
              vector-effect="non-scaling-stroke"
            />
          </g>
          <g class="text-gray-500 dark:text-gray-400" fill="currentColor">
            <text
              v-for="y in Y_TICKS"
              :key="y"
              :x="CHART.left - 2"
              :y="yOf(y)"
              text-anchor="end"
              dominant-baseline="middle"
              font-size="6"
            >
              {{ y }}%
            </text>
          </g>
          <polyline
            v-if="chartPoints.length > 1"
            :points="chartPoints.map((p) => `${p.x},${p.y}`).join(' ')"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
          <circle
            v-for="(p, i) in chartPoints"
            :key="i"
            :cx="p.x"
            :cy="p.y"
            r="2"
            fill="currentColor"
          />
        </svg>
        <div
          class="flex justify-between text-xs text-gray-500 dark:text-gray-400"
          aria-hidden="true"
        >
          <span>{{ formatDate(points[0].checkedAt) }}</span>
          <span>{{ formatDate(points[points.length - 1].checkedAt) }}</span>
        </div>
        <table
          id="progress-chart-data"
          class="sr-only"
          data-testid="chart-data"
        >
          <caption>
            Taux de complétion par évaluation
          </caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Progression</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(p, i) in points" :key="i">
              <td>{{ formatDateTime(p.checkedAt) }}</td>
              <td>{{ Math.round(p.percent) }}%</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Détail par tâche -->
      <section
        class="rounded-lg border bg-white p-4 shadow-xs dark:bg-gray-800 dark:border-gray-700"
        aria-labelledby="progress-tasks"
      >
        <h2 id="progress-tasks" class="font-semibold mb-2">Détail par tâche</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="text-left text-xs text-gray-500 dark:text-gray-400">
              <tr>
                <th scope="col" class="py-1 pr-2">Tâche</th>
                <th scope="col" class="py-1 px-2 text-right">Trouvées</th>
                <th scope="col" class="py-1 px-2 text-right">Manquantes</th>
                <th scope="col" class="py-1 px-2 text-right">%</th>
                <th scope="col" class="py-1 pl-2">Fin estimée</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="t in latest.tasks"
                :key="t.task_id"
                class="border-t dark:border-gray-700"
                :class="{ 'opacity-60': !t.supported_for_progress }"
                data-testid="task-row"
              >
                <th scope="row" class="py-1 pr-2 text-left font-normal">
                  {{ t.title || `Tâche ${t.order + 1}` }}
                  <span
                    v-if="!t.supported_for_progress"
                    class="block text-xs text-gray-500 dark:text-gray-400"
                  >
                    Non prise en compte dans la progression
                  </span>
                  <span
                    v-if="t.notes.length"
                    class="block text-xs text-gray-500 dark:text-gray-400"
                  >
                    {{ t.notes.map(noteLabel).join(", ") }}
                  </span>
                </th>
                <td class="py-1 px-2 text-right tabular-nums">
                  {{ t.current_count }} / {{ t.min_count }}
                </td>
                <td
                  class="py-1 px-2 text-right tabular-nums"
                  data-testid="missing"
                >
                  {{ Math.max(0, t.min_count - t.current_count) }}
                </td>
                <td class="py-1 px-2 text-right tabular-nums">
                  {{ Math.round(t.percent) }}%
                </td>
                <td class="py-1 pl-2">
                  {{
                    t.estimated_completion_at
                      ? formatDate(t.estimated_completion_at)
                      : "-"
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { ArrowLeftIcon, ArrowPathIcon } from "@heroicons/vue/24/outline";
import { useProgress } from "@/composables/useProgress";
import { parseApiDate } from "@/utils/dates";

const CHART = { width: 300, height: 100, pad: 4, left: 22 };
const Y_TICKS = [0, 50, 100];

/** French labels for the diagnostic notes the backend writes on task snapshots. */
const NOTE_LABELS: Record<string, string> = {
  "or/not unsupported in MVP":
    "conditions OU / SAUF pas encore prises en charge",
  "user override: done": "Validée manuellement",
};
const noteLabel = (note: string) => NOTE_LABELS[note] ?? note;

const route = useRoute();
const router = useRouter();
const ucId = () => route.params.ucId as string;
const { latest, points, loading, error, evaluating, fetch, evaluate } =
  useProgress(ucId);

// the component is reused when only :ucId changes
watch(ucId, () => fetch());

function goBack() {
  if (window.history.state?.back) {
    router.back();
  } else {
    router.push({ name: "userChallengeDetails", params: { id: ucId() } });
  }
}

const progressBarStyle = computed(() => {
  const pct = Math.min(latest.value?.aggregate.percent ?? 0, 100);
  if (pct >= 100) {
    return { width: "100%", background: "#22c55e" };
  }
  return {
    width: "100%",
    background:
      "linear-gradient(to right, #ef4444 0%, #f97316 20%, #22c55e 55%)",
    clipPath: `inset(0 ${100 - pct}% 0 0)`,
  };
});

function yOf(percent: number) {
  const inner = CHART.height - 2 * CHART.pad;
  return CHART.pad + inner * (1 - Math.min(Math.max(percent, 0), 100) / 100);
}

/** Points placed on a time axis; a single point (or a zero time span) sits in the middle. */
const chartPoints = computed(() => {
  const times = points.value.map((p) => parseApiDate(p.checkedAt).getTime());
  const first = Math.min(...times);
  const span = Math.max(...times) - first;
  const inner = CHART.width - CHART.left - CHART.pad;
  return points.value.map((p, i) => ({
    ...p,
    x:
      CHART.left + (span > 0 ? ((times[i] - first) / span) * inner : inner / 2),
    y: yOf(p.percent),
  }));
});

const formatDate = (iso: string) =>
  parseApiDate(iso).toLocaleDateString("fr-FR");
const formatDateTime = (iso: string) =>
  parseApiDate(iso).toLocaleString("fr-FR");

async function onEvaluate() {
  const message = await evaluate();
  if (message) {
    toast.error("Erreur d'évaluation", { description: message });
  } else {
    toast.success("Progression évaluée");
  }
}

// started during setup so the first render already shows the loading state
fetch();
</script>

// src/composables/useProgress.ts
import { ref, computed } from "vue";
import api from "@/api/http";
import { useApiErrorHandler } from "@/composables/useApiErrorHandler";
import type { ProgressResponse, ProgressSnapshot } from "@/types/challenges";

const HISTORY_LIMIT = 50;

/**
 * Progress of one UserChallenge: latest snapshot, short history and manual evaluation.
 * @param ucId - UserChallenge id
 */
export function useProgress(ucId: string) {
  const latest = ref<ProgressSnapshot | null>(null);
  const history = ref<ProgressResponse["history"]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const evaluating = ref(false);
  const { handleApiError } = useApiErrorHandler();

  /** Chart points, oldest first (the API returns history newest first, without latest). */
  const points = computed(() => {
    const all = [...history.value].reverse();
    if (latest.value) all.push(latest.value);
    return all.map((s) => ({
      checkedAt: s.checked_at,
      percent: s.aggregate.percent,
    }));
  });

  async function fetch() {
    loading.value = true;
    error.value = null;
    try {
      const { data } = await api.get<ProgressResponse>(
        `/my/challenges/${ucId}/progress`,
        { params: { limit: HISTORY_LIMIT } },
      );
      latest.value = data.latest;
      history.value = data.history ?? [];
    } catch (e: unknown) {
      error.value = handleApiError(e).message;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Runs a new evaluation, then reloads the progress.
   * @returns null on success, the error message otherwise
   */
  async function evaluate(): Promise<string | null> {
    evaluating.value = true;
    try {
      await api.post(`/my/challenges/${ucId}/progress/evaluate`);
      await fetch();
      return null;
    } catch (e: unknown) {
      return handleApiError(e).message;
    } finally {
      evaluating.value = false;
    }
  }

  return {
    latest,
    history,
    points,
    loading,
    error,
    evaluating,
    fetch,
    evaluate,
  };
}

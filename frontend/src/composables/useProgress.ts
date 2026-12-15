// src/composables/useProgress.ts
import { ref, computed, toValue, type MaybeRefOrGetter } from "vue";
import api from "@/api/http";
import { useApiErrorHandler } from "@/composables/useApiErrorHandler";
import type { ProgressResponse, ProgressSnapshot } from "@/types/challenges";

const HISTORY_LIMIT = 50;

/**
 * Progress of one UserChallenge: latest snapshot, short history and manual evaluation.
 * @param ucId - UserChallenge id, or a ref/getter when it can change (route param)
 */
export function useProgress(ucId: MaybeRefOrGetter<string>) {
  const latest = ref<ProgressSnapshot | null>(null);
  const history = ref<ProgressResponse["history"]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const evaluating = ref(false);
  const { handleApiError } = useApiErrorHandler();
  // Only the most recent request may write state; older responses are dropped.
  let requestId = 0;
  let loadedId: string | null = null;

  /** Chart points, oldest first (the API returns history newest first, without latest). */
  const points = computed(() => {
    const all = [...history.value].reverse();
    if (latest.value) all.push(latest.value);
    return all.map((s) => ({
      checkedAt: s.checked_at,
      percent: s.aggregate.percent,
    }));
  });

  /**
   * Loads the progress of the current id.
   * @returns null on success or when superseded, the error message otherwise
   */
  async function fetch(): Promise<string | null> {
    const id = toValue(ucId);
    const current = ++requestId;
    if (id !== loadedId) {
      latest.value = null;
      history.value = [];
      loadedId = id;
    }
    loading.value = true;
    error.value = null;
    try {
      const { data } = await api.get<ProgressResponse>(
        `/my/challenges/${id}/progress`,
        { params: { limit: HISTORY_LIMIT } },
      );
      if (current !== requestId) return null;
      latest.value = data.latest;
      history.value = data.history ?? [];
      return null;
    } catch (e: unknown) {
      if (current !== requestId) return null;
      error.value = handleApiError(e).message;
      return error.value;
    } finally {
      if (current === requestId) loading.value = false;
    }
  }

  /**
   * Runs a new evaluation, then reloads the progress.
   * @returns null on success, the error message of the evaluation or of the reload otherwise
   */
  async function evaluate(): Promise<string | null> {
    evaluating.value = true;
    try {
      await api.post(`/my/challenges/${toValue(ucId)}/progress/evaluate`);
      return await fetch();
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

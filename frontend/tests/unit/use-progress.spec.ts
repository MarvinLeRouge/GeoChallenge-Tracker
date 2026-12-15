import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";
import { useProgress } from "@/composables/useProgress";

const mockGet = vi.hoisted(() => vi.fn());
const mockPost = vi.hoisted(() => vi.fn());

vi.mock("@/api/http", () => ({
  default: { get: mockGet, post: mockPost },
}));

vi.mock("@/composables/useApiErrorHandler", () => ({
  useApiErrorHandler: () => ({
    handleApiError: vi.fn().mockReturnValue({ message: "API error" }),
  }),
}));

const aggregate = (percent: number, checked_at: string) => ({
  percent,
  tasks_done: 1,
  tasks_total: 2,
  checked_at,
});

const response = {
  latest: {
    id: "p3",
    checked_at: "2024-03-01T00:00:00Z",
    aggregate: aggregate(60, "2024-03-01T00:00:00Z"),
    tasks: [],
  },
  history: [
    { checked_at: "2024-02-01T00:00:00Z", aggregate: aggregate(40, "x") },
    { checked_at: "2024-01-01T00:00:00Z", aggregate: aggregate(20, "x") },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetch", () => {
  it("loads latest and history with a 50-point limit", async () => {
    mockGet.mockResolvedValueOnce({ data: response });
    const { latest, history, loading, fetch } = useProgress("uc-1");
    const promise = fetch();
    expect(loading.value).toBe(true);
    await promise;
    expect(mockGet).toHaveBeenCalledWith("/my/challenges/uc-1/progress", {
      params: { limit: 50 },
    });
    expect(latest.value?.id).toBe("p3");
    expect(history.value).toHaveLength(2);
    expect(loading.value).toBe(false);
  });

  it("builds chronological points from history and latest", async () => {
    mockGet.mockResolvedValueOnce({ data: response });
    const { points, fetch } = useProgress("uc-1");
    await fetch();
    expect(points.value.map((p) => p.percent)).toEqual([20, 40, 60]);
  });

  it("handles an empty response", async () => {
    mockGet.mockResolvedValueOnce({ data: { latest: null, history: [] } });
    const { latest, history, points, error, fetch } = useProgress("uc-1");
    await fetch();
    expect(latest.value).toBeNull();
    expect(history.value).toEqual([]);
    expect(points.value).toEqual([]);
    expect(error.value).toBeNull();
  });

  it("tolerates a missing history field", async () => {
    mockGet.mockResolvedValueOnce({ data: { latest: null } });
    const { history, fetch } = useProgress("uc-1");
    await fetch();
    expect(history.value).toEqual([]);
  });

  it("sets error on failure and reports it", async () => {
    mockGet.mockRejectedValueOnce(new Error("Network error"));
    const { error, loading, fetch } = useProgress("uc-1");
    expect(await fetch()).toBe("API error");
    expect(error.value).toBe("API error");
    expect(loading.value).toBe(false);
  });
});

describe("reactive id and stale responses", () => {
  it("reads the current id from a ref and clears data when it changes", async () => {
    mockGet.mockResolvedValue({ data: response });
    const id = ref("uc-1");
    const { latest, fetch } = useProgress(id);
    await fetch();
    expect(latest.value?.id).toBe("p3");
    id.value = "uc-2";
    mockGet.mockReturnValueOnce(new Promise(() => {}));
    void fetch();
    expect(mockGet).toHaveBeenLastCalledWith("/my/challenges/uc-2/progress", {
      params: { limit: 50 },
    });
    expect(latest.value).toBeNull();
  });

  it("ignores a response that arrives after a newer request", async () => {
    let resolveOld: (v: unknown) => void = () => {};
    mockGet
      .mockReturnValueOnce(new Promise((r) => (resolveOld = r)))
      .mockResolvedValueOnce({ data: { latest: null, history: [] } });
    const { latest, loading, fetch } = useProgress(() => "uc-1");
    const old = fetch();
    await fetch();
    resolveOld({ data: response });
    expect(await old).toBeNull();
    expect(latest.value).toBeNull();
    expect(loading.value).toBe(false);
  });

  it("ignores a stale failure", async () => {
    let rejectOld: (e: unknown) => void = () => {};
    mockGet
      .mockReturnValueOnce(new Promise((_, r) => (rejectOld = r)))
      .mockResolvedValueOnce({ data: response });
    const { error, latest, fetch } = useProgress("uc-1");
    const old = fetch();
    await fetch();
    rejectOld(new Error("late"));
    expect(await old).toBeNull();
    expect(error.value).toBeNull();
    expect(latest.value?.id).toBe("p3");
  });
});

describe("evaluate", () => {
  it("reports a failed reload after a successful evaluation", async () => {
    mockPost.mockResolvedValueOnce({ data: {} });
    mockGet.mockRejectedValueOnce(new Error("reload failed"));
    const { evaluate, error } = useProgress("uc-1");
    expect(await evaluate()).toBe("API error");
    expect(error.value).toBe("API error");
  });

  it("posts the evaluation then refetches", async () => {
    mockPost.mockResolvedValueOnce({ data: {} });
    mockGet.mockResolvedValueOnce({ data: response });
    const { evaluate, evaluating, latest } = useProgress("uc-1");
    const promise = evaluate();
    expect(evaluating.value).toBe(true);
    expect(await promise).toBeNull();
    expect(mockPost).toHaveBeenCalledWith(
      "/my/challenges/uc-1/progress/evaluate",
    );
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(latest.value?.id).toBe("p3");
    expect(evaluating.value).toBe(false);
  });

  it("returns the error message without touching the page error", async () => {
    mockPost.mockRejectedValueOnce(new Error("boom"));
    const { evaluate, evaluating, error } = useProgress("uc-1");
    expect(await evaluate()).toBe("API error");
    expect(error.value).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
    expect(evaluating.value).toBe(false);
  });
});

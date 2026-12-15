import { describe, it, expect, vi, beforeEach } from "vitest";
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

  it("sets error on failure", async () => {
    mockGet.mockRejectedValueOnce(new Error("Network error"));
    const { error, loading, fetch } = useProgress("uc-1");
    await fetch();
    expect(error.value).toBe("API error");
    expect(loading.value).toBe(false);
  });
});

describe("evaluate", () => {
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

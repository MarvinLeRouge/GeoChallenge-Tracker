import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mockGet = vi.hoisted(() => vi.fn());
const mockPost = vi.hoisted(() => vi.fn());
const mockRouterBack = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());
const mockToastError = vi.hoisted(() => vi.fn());

vi.mock("@/api/http", () => ({
  default: { get: mockGet, post: mockPost },
}));

vi.mock("@/composables/useApiErrorHandler", () => ({
  useApiErrorHandler: () => ({
    handleApiError: () => ({ message: "Erreur API" }),
  }),
}));

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { ucId: "uc1" } }),
  useRouter: () => ({ back: mockRouterBack }),
}));

vi.mock("vue-sonner", () => ({
  toast: { success: mockToastSuccess, error: mockToastError },
}));

vi.mock("@heroicons/vue/24/outline", () => ({
  ArrowLeftIcon: { template: "<span />" },
  ArrowPathIcon: { template: "<span />" },
}));

import Progress from "@/pages/userChallenges/Progress.vue";

const aggregate = (percent: number, checked_at = "2024-03-01T00:00:00Z") => ({
  percent,
  tasks_done: 1,
  tasks_total: 3,
  checked_at,
});

const task = (overrides = {}) => ({
  task_id: "t1",
  order: 0,
  title: "Tâche A",
  supported_for_progress: true,
  min_count: 10,
  current_count: 4,
  percent: 40,
  notes: [],
  estimated_completion_at: null,
  ...overrides,
});

const makeResponse = (overrides = {}) => ({
  latest: {
    id: "p2",
    checked_at: "2024-03-01T00:00:00Z",
    aggregate: aggregate(60),
    tasks: [
      task(),
      task({
        task_id: "t2",
        title: "Tâche B",
        min_count: 5,
        current_count: 8,
        percent: 100,
        estimated_completion_at: "2024-04-01T00:00:00Z",
      }),
      task({
        task_id: "t3",
        title: null,
        order: 2,
        supported_for_progress: false,
        min_count: 0,
        current_count: 0,
        percent: 0,
        notes: ["unsupported:or-not"],
      }),
    ],
  },
  history: [
    {
      checked_at: "2024-02-01T00:00:00Z",
      aggregate: aggregate(30, "2024-02-01T00:00:00Z"),
    },
  ],
  ...overrides,
});

const rows = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('[data-testid="task-row"]');

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockResolvedValue({ data: makeResponse() });
  mockPost.mockResolvedValue({ data: {} });
});

describe("Progress page", () => {
  it("fetches the progress of the route challenge", async () => {
    mount(Progress);
    await flushPromises();
    expect(mockGet).toHaveBeenCalledWith("/my/challenges/uc1/progress", {
      params: { limit: 50 },
    });
  });

  it("shows a loading state before the data arrives", () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const wrapper = mount(Progress);
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("Chargement");
  });

  it("renders the global percent and task counts", async () => {
    const wrapper = mount(Progress);
    await flushPromises();
    expect(wrapper.text()).toContain("60%");
    expect(wrapper.text()).toContain("1/3 tâches");
  });

  it("renders one row per task with current/min and missing counts", async () => {
    const wrapper = mount(Progress);
    await flushPromises();
    const r = rows(wrapper);
    expect(r).toHaveLength(3);
    expect(r[0].text()).toContain("Tâche A");
    expect(r[0].text()).toContain("4 / 10");
    expect(r[0].find('[data-testid="missing"]').text()).toBe("6");
    // over the threshold: nothing missing
    expect(r[1].find('[data-testid="missing"]').text()).toBe("0");
    expect(r[1].text()).toContain(
      new Date("2024-04-01T00:00:00Z").toLocaleDateString(),
    );
  });

  it("greys out unsupported tasks and shows their notes", async () => {
    const wrapper = mount(Progress);
    await flushPromises();
    const unsupported = rows(wrapper)[2];
    expect(unsupported.classes()).toContain("opacity-60");
    expect(unsupported.text()).toContain("Tâche 3");
    expect(unsupported.text()).toContain("unsupported:or-not");
    expect(unsupported.find('[data-testid="missing"]').text()).toBe("0");
  });

  it("renders the chart and its accessible data table", async () => {
    const wrapper = mount(Progress);
    await flushPromises();
    const svg = wrapper.find("svg[role='img']");
    expect(svg.exists()).toBe(true);
    expect(svg.findAll("circle")).toHaveLength(2);
    const table = wrapper.find('[data-testid="chart-data"]');
    expect(table.findAll("tbody tr")).toHaveLength(2);
    // chronological order: oldest first
    expect(table.findAll("tbody tr")[0].text()).toContain("30%");
    expect(table.findAll("tbody tr")[1].text()).toContain("60%");
  });

  it("draws a single point when there is no history", async () => {
    mockGet.mockResolvedValue({ data: makeResponse({ history: [] }) });
    const wrapper = mount(Progress);
    await flushPromises();
    const circles = wrapper.findAll("svg[role='img'] circle");
    expect(circles).toHaveLength(1);
    expect(circles[0].attributes("cx")).not.toBe("NaN");
  });

  it("shows the empty state when no evaluation exists", async () => {
    mockGet.mockResolvedValue({ data: { latest: null, history: [] } });
    const wrapper = mount(Progress);
    await flushPromises();
    expect(wrapper.text()).toContain("Aucune évaluation");
    expect(wrapper.find("svg[role='img']").exists()).toBe(false);
    expect(wrapper.find('[data-testid="evaluate"]').exists()).toBe(true);
  });

  it("shows the error and retries on demand", async () => {
    mockGet.mockRejectedValueOnce(new Error("fail"));
    const wrapper = mount(Progress);
    await flushPromises();
    expect(wrapper.text()).toContain("Erreur API");
    await wrapper.find('[data-testid="retry"]').trigger("click");
    await flushPromises();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).toContain("60%");
  });

  it("disables the button while evaluating, then toasts and refetches", async () => {
    let resolvePost: (v: unknown) => void = () => {};
    mockPost.mockReturnValue(new Promise((r) => (resolvePost = r)));
    const wrapper = mount(Progress);
    await flushPromises();
    const button = wrapper.find('[data-testid="evaluate"]');
    await button.trigger("click");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.attributes("aria-busy")).toBe("true");
    expect(wrapper.find('[role="status"]').text()).toContain("Évaluation");
    resolvePost({ data: {} });
    await flushPromises();
    expect(mockPost).toHaveBeenCalledWith(
      "/my/challenges/uc1/progress/evaluate",
    );
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockToastSuccess).toHaveBeenCalled();
    expect(button.attributes("disabled")).toBeUndefined();
  });

  it("toasts an error when the evaluation fails", async () => {
    mockPost.mockRejectedValue(new Error("boom"));
    const wrapper = mount(Progress);
    await flushPromises();
    await wrapper.find('[data-testid="evaluate"]').trigger("click");
    await flushPromises();
    expect(mockToastError).toHaveBeenCalledWith("Erreur d'évaluation", {
      description: "Erreur API",
    });
    expect(wrapper.text()).toContain("60%");
  });

  it("goes back on the back button", async () => {
    const wrapper = mount(Progress);
    await flushPromises();
    await wrapper.find('[data-testid="back"]').trigger("click");
    expect(mockRouterBack).toHaveBeenCalled();
  });

  it("shows a full green bar at 100%", async () => {
    mockGet.mockResolvedValue({
      data: makeResponse({
        latest: { ...makeResponse().latest, aggregate: aggregate(100) },
      }),
    });
    const wrapper = mount(Progress);
    await flushPromises();
    const bar = wrapper.find('[role="progressbar"] div');
    expect(bar.attributes("style")).toContain("width: 100%");
    expect(
      wrapper.find('[role="progressbar"]').attributes("aria-valuenow"),
    ).toBe("100");
  });
});

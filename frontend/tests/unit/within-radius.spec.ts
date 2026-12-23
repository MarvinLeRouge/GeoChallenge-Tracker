import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";

vi.mock("@/api/http", () => ({ default: { get: vi.fn() } }));
vi.mock("leaflet", () => ({ default: {} }));
vi.mock("leaflet.markercluster", () => ({}));
vi.mock("vue-sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/components/map/MapBase.vue", () => ({
  // Like MapBase, declares no "click" emit: a parent @click lands on the root div
  default: {
    name: "MapBase",
    template: '<div data-testid="map" />',
    methods: { enablePick() {} },
  },
}));

import WithinRadius from "@/pages/caches/WithinRadius.vue";

describe("WithinRadius", () => {
  it("does not crash on a native click on the map while picking the center", async () => {
    const errors: unknown[] = [];
    const wrapper = mount(WithinRadius, {
      global: { config: { errorHandler: (err) => void errors.push(err) } },
    });

    await wrapper
      .find('button[aria-label="Choisir sur la carte"]')
      .trigger("click");
    // a browser click Leaflet ignores (e.g. the click ending a map drag)
    await wrapper.find('[data-testid="map"]').trigger("click");

    expect(errors).toEqual([]);
    expect(wrapper.text()).toContain(
      "Cliquez sur la carte pour choisir le centre",
    );
  });
});

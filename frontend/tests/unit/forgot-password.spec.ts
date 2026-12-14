import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mockPost = vi.hoisted(() => vi.fn());
vi.mock("@/api/http", () => ({ default: { post: mockPost } }));

import ForgotPassword from "@/pages/auth/ForgotPassword.vue";

const mountPage = () =>
  mount(ForgotPassword, { global: { stubs: { RouterLink: true } } });

beforeEach(() => vi.clearAllMocks());

describe("ForgotPassword", () => {
  it("posts the email and shows the same confirmation whatever the account", async () => {
    mockPost.mockResolvedValueOnce({});
    const wrapper = mountPage();

    await wrapper.find('input[type="email"]').setValue("ada@example.com");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(mockPost).toHaveBeenCalledWith("/auth/forgot-password", {
      email: "ada@example.com",
    });
    expect(wrapper.find('[role="status"]').text()).toContain(
      "Si un compte existe",
    );
    expect(wrapper.find('input[type="email"]').exists()).toBe(false);
  });

  it("shows the backend error, translated, when the request fails", async () => {
    mockPost.mockRejectedValueOnce({
      response: {
        data: {
          success: false,
          error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many" },
        },
      },
    });
    const wrapper = mountPage();

    await wrapper.find('input[type="email"]').setValue("ada@example.com");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Trop de tentatives");
  });

  it("falls back to a generic message without a backend error", async () => {
    mockPost.mockRejectedValueOnce(new Error("network"));
    const wrapper = mountPage();

    await wrapper.find('input[type="email"]').setValue("ada@example.com");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain("L'envoi a échoué");
  });
});

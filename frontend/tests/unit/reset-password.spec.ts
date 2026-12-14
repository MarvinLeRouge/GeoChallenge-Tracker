import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mockPost = vi.hoisted(() => vi.fn());
const mockReplace = vi.hoisted(() => vi.fn());
const mockUseRoute = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());

vi.mock("@/api/http", () => ({ default: { post: mockPost } }));
vi.mock("vue-router", () => ({
  useRoute: mockUseRoute,
  useRouter: () => ({ replace: mockReplace }),
}));
vi.mock("vue-sonner", () => ({ toast: { success: mockToastSuccess } }));

import ResetPassword from "@/pages/auth/ResetPassword.vue";

const mountPage = () =>
  mount(ResetPassword, { global: { stubs: { RouterLink: true } } });

async function fill(
  wrapper: ReturnType<typeof mountPage>,
  pwd: string,
  confirm: string,
) {
  await wrapper.find("#new-password").setValue(pwd);
  await wrapper.find("#confirm-password").setValue(confirm);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUseRoute.mockReturnValue({ query: { token: "tok-123" } });
});

describe("ResetPassword", () => {
  it("posts the token and new password, then goes to login", async () => {
    mockPost.mockResolvedValueOnce({});
    const wrapper = mountPage();

    await fill(wrapper, "NewPass456!", "NewPass456!");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(mockPost).toHaveBeenCalledWith("/auth/reset-password", {
      token: "tok-123",
      new_password: "NewPass456!",
    });
    expect(mockToastSuccess).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenNthCalledWith(1, { query: {} });
    expect(mockReplace).toHaveBeenLastCalledWith({ name: "auth/login" });
  });

  it("does not submit while the confirmation differs", async () => {
    const wrapper = mountPage();

    await fill(wrapper, "NewPass456!", "Other");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Ne correspond pas");
    expect(
      wrapper.find('button[type="submit"]').attributes("disabled"),
    ).toBeDefined();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("shows the translated error for an invalid or used token", async () => {
    mockPost.mockRejectedValueOnce({
      response: {
        data: {
          success: false,
          error: { code: "RESET_TOKEN_INVALID", message: "Invalid" },
        },
      },
    });
    const wrapper = mountPage();

    await fill(wrapper, "NewPass456!", "NewPass456!");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("lien de réinitialisation est invalide");
    expect(mockReplace).not.toHaveBeenCalledWith({ name: "auth/login" });
  });

  it("shows the password policy error, not the invalid link message", async () => {
    mockPost.mockRejectedValueOnce({
      response: {
        data: {
          success: false,
          error: { code: "PASSWORD_NO_DIGIT", message: "No digit" },
        },
      },
    });
    const wrapper = mountPage();

    await fill(wrapper, "NoDigits!!", "NoDigits!!");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain(
      "au moins un chiffre",
    );
  });

  it("ignores a repeated token parameter", () => {
    mockUseRoute.mockReturnValue({ query: { token: ["a", "b"] } });
    const wrapper = mountPage();

    expect(wrapper.text()).toContain("invalide ou incomplet");
  });

  it("falls back to a generic message without a backend error", async () => {
    mockPost.mockRejectedValueOnce(new Error("network"));
    const wrapper = mountPage();

    await fill(wrapper, "NewPass456!", "NewPass456!");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("invalide ou a expiré");
  });

  it("explains a link without token and hides the form", () => {
    mockUseRoute.mockReturnValue({ query: {} });
    const wrapper = mountPage();

    expect(wrapper.text()).toContain("invalide ou incomplet");
    expect(wrapper.find("#new-password").exists()).toBe(false);
  });
});

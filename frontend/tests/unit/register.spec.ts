import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mockPost = vi.hoisted(() => vi.fn());
const mockReplace = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());
const mockToastError = vi.hoisted(() => vi.fn());
const mockIsAxiosError = vi.hoisted(() => vi.fn(() => false));

vi.mock("@/api/http", () => ({ default: { post: mockPost } }));
vi.mock("vue-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
vi.mock("vue-sonner", () => ({
  toast: { success: mockToastSuccess, error: mockToastError },
}));
vi.mock("axios", () => ({ isAxiosError: mockIsAxiosError }));

import Register from "@/pages/auth/Register.vue";

beforeEach(() => {
  vi.clearAllMocks();
  mockIsAxiosError.mockReturnValue(false);
});

/** Fill form fields and trigger submit */
async function fillAndSubmit(
  wrapper: ReturnType<typeof mount>,
  {
    username = "alice",
    email = "alice@example.com",
    password = "Str0ng!",
    confirm = "Str0ng!",
  } = {},
) {
  await wrapper.find('input[autocomplete="username"]').setValue(username);
  await wrapper.find('input[autocomplete="email"]').setValue(email);
  await wrapper.find('input[autocomplete="new-password"]').setValue(password);
  const confirms = wrapper.findAll('input[autocomplete="new-password"]');
  await confirms[1].setValue(confirm);
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

describe("Register", () => {
  it("shows toast error and aborts when passwords do not match", async () => {
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper, { password: "abc", confirm: "xyz" });

    expect(mockPost).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith(
      "Sécurité du mot de passe",
      expect.any(Object),
    );
  });

  it("posts registration data and redirects to login on success", async () => {
    mockPost.mockResolvedValueOnce({ data: {} });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockPost).toHaveBeenCalledWith("/auth/register", {
      username: "alice",
      email: "alice@example.com",
      password: "Str0ng!",
    });
    expect(mockToastSuccess).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("handles 422 validation error", async () => {
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          detail: [{ msg: "password too weak", loc: ["body", "password"] }],
        },
      },
    });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith(
      "Sécurité du mot de passe",
      expect.any(Object),
    );
  });

  it("handles 422 validation error in the backend envelope", async () => {
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Validation failed",
            details: [
              {
                field: "body -> password",
                message: "password too weak",
                type: "value_error",
              },
            ],
          },
        },
      },
    });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith("Sécurité du mot de passe", {
      description: "password too weak",
    });
  });

  it("handles 422 with non-password field error", async () => {
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { detail: [{ msg: "invalid email", loc: ["body", "email"] }] },
      },
    });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith(
      "Champs invalides",
      expect.any(Object),
    );
  });

  it("handles 400 weak password error", async () => {
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({
      response: { status: 400, data: { detail: "Mot de passe trop court." } },
    });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith(
      "Sécurité du mot de passe",
      expect.any(Object),
    );
  });

  it("handles 409 conflict (duplicate username/email)", async () => {
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({
      response: { status: 409, data: {} },
    });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith(
      "Inscription impossible",
      expect.any(Object),
    );
  });

  it.each([
    [
      "422 with no usable message",
      {
        status: 422,
        data: { detail: [{ loc: ["body", "email"] }, { msg: "" }] },
      },
      "Champs invalides",
      "Veuillez corriger les champs.",
    ],
    [
      "422 with a password message but no loc",
      { status: 422, data: { detail: [{ msg: "Mot de passe trop court" }] } },
      "Sécurité du mot de passe",
      "Mot de passe trop court",
    ],
    [
      "422 with a string detail",
      { status: 422, data: { detail: "bad input" } },
      "Champs invalides",
      "bad input",
    ],
    [
      "400 without detail",
      { status: 400, data: {} },
      "Sécurité du mot de passe",
      "Mot de passe trop faible.",
    ],
    [
      "400 with a string detail",
      { status: 400, data: { detail: "too weak" } },
      "Sécurité du mot de passe",
      "too weak",
    ],
    [
      "409 conflict",
      { status: 409, data: {} },
      "Inscription impossible",
      "Nom d’utilisateur ou email déjà utilisés.",
    ],
    [
      "other status with a string detail",
      { status: 503, data: { detail: "Service unavailable" } },
      "Erreur",
      "Service unavailable",
    ],
    [
      "other status without detail",
      { status: 500, data: {} },
      "Erreur",
      "Inscription impossible.",
    ],
  ])(
    "maps %s to its toast and message",
    async (_case, response, title, message) => {
      mockIsAxiosError.mockReturnValue(true);
      mockPost.mockRejectedValueOnce({ response });
      const wrapper = mount(Register, {
        global: { stubs: { RouterLink: true } },
      });

      await fillAndSubmit(wrapper);

      expect(mockToastError).toHaveBeenCalledWith(title, {
        description: message,
      });
      expect(wrapper.text()).toContain(message);
    },
  );

  it("falls back to a generic message for a non-axios error", async () => {
    mockPost.mockRejectedValueOnce(new Error("boom"));
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith("Erreur", {
      description: "Inscription impossible.",
    });
  });

  it("handles unexpected errors gracefully", async () => {
    mockIsAxiosError.mockReturnValue(true);
    mockPost.mockRejectedValueOnce({
      response: { status: 503, data: { detail: "Service unavailable" } },
    });
    const wrapper = mount(Register, {
      global: { stubs: { RouterLink: true } },
    });

    await fillAndSubmit(wrapper);

    expect(mockToastError).toHaveBeenCalledWith("Erreur", expect.any(Object));
  });
});

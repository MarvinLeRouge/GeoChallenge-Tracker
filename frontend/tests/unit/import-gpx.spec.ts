import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mockPost = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());
const mockToastError = vi.hoisted(() => vi.fn());

vi.mock("@/api/http", () => ({ default: { post: mockPost } }));
vi.mock("vue-sonner", () => ({
  toast: { success: mockToastSuccess, error: mockToastError },
}));

import ImportGpx from "@/pages/caches/ImportGpx.vue";

beforeEach(() => vi.clearAllMocks());

async function pickAndSubmit(wrapper: ReturnType<typeof mount>) {
  const input = wrapper.find('input[type="file"]');
  Object.defineProperty(input.element, "files", {
    value: [new File(["<gpx/>"], "caches.gpx")],
  });
  await input.trigger("change");
  await wrapper.find("form").trigger("submit");
  await flushPromises();
}

const httpError = (status: number, detail?: string) => ({
  isAxiosError: true,
  response: { status, data: detail ? { detail } : {} },
});

async function errorShownFor(rejection: unknown): Promise<string> {
  mockPost.mockRejectedValueOnce(rejection);
  const wrapper = mount(ImportGpx);
  await pickAndSubmit(wrapper);
  expect(mockToastError).toHaveBeenCalledOnce();
  const [title, { description }] = mockToastError.mock.calls[0];
  expect(title).toBe("Import échoué");
  expect(wrapper.text()).toContain(description);
  return description;
}

describe("ImportGpx", () => {
  it("does not post without a file", async () => {
    const wrapper = mount(ImportGpx);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("posts the file with the import options and shows the result", async () => {
    mockPost.mockImplementationOnce(async (_url, _fd, config) => {
      config.onUploadProgress({ loaded: 1, total: 4 });
      config.onUploadProgress({ loaded: 1 });
      return { data: { summary: { nb_inserted: 3 } } };
    });
    const wrapper = mount(ImportGpx);
    await pickAndSubmit(wrapper);

    const [url, fd, config] = mockPost.mock.calls[0];
    expect(url).toBe("/caches/upload-gpx");
    expect((fd as FormData).get("file")).toBeInstanceOf(File);
    expect(config.params).toEqual({ import_mode: "all", source_type: "auto" });
    expect(mockToastSuccess).toHaveBeenCalledWith("GPX importé", {
      description: "Vos données ont été mises à jour.",
    });
    expect(wrapper.text()).toContain("nb inserted");
  });

  it.each([
    [httpError(400, "Bad GPX"), "Bad GPX"],
    [httpError(400), "Fichier GPX/ZIP invalide ou mal formé."],
    [httpError(413, "Too big"), "Too big"],
    [httpError(413), "Fichier trop volumineux (limite dépassée)."],
    [httpError(500, "Boom"), "Boom"],
    [httpError(500), "Erreur 500"],
    [httpError(0), "Import impossible."],
    [
      { isAxiosError: true, code: "ERR_NETWORK", message: "Network Error" },
      "Fichier trop volumineux (connexion réinitialisée).",
    ],
    [
      { isAxiosError: true, code: "ECONNRESET", message: "reset" },
      "Fichier trop volumineux (connexion réinitialisée).",
    ],
    [{ isAxiosError: true, code: "ETIMEDOUT", message: "timeout" }, "timeout"],
    [new Error("not axios"), "Import impossible."],
  ])("maps %o to its error message", async (rejection, expected) => {
    expect(await errorShownFor(rejection)).toBe(expected);
  });
});

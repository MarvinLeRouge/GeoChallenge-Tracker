import { describe, it, expect } from "vitest";
import { parseApiDate } from "@/utils/dates";

describe("parseApiDate", () => {
  it("reads a naive backend datetime as UTC", () => {
    expect(parseApiDate("2024-04-01T23:30:00").toISOString()).toBe(
      "2024-04-01T23:30:00.000Z",
    );
  });

  it("keeps an explicit offset", () => {
    expect(parseApiDate("2024-04-01T23:30:00+02:00").toISOString()).toBe(
      "2024-04-01T21:30:00.000Z",
    );
    expect(parseApiDate("2024-04-01T23:30:00.123Z").toISOString()).toBe(
      "2024-04-01T23:30:00.123Z",
    );
  });
});

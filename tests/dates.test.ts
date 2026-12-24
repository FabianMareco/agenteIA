import { describe, expect, it } from "vitest";
import { addDays, diffDays, isIsoDate, todayIso, weekStart } from "@/lib/dates";

describe("dates", () => {
  it("suma días y calcula diferencias cruzando meses", () => {
    expect(addDays("2027-01-30", 3)).toBe("2027-02-02");
    expect(diffDays("2027-01-30", "2027-02-02")).toBe(3);
  });
  it("calcula el lunes de la semana", () => {
    expect(weekStart("2027-01-07")).toBe("2027-01-04");
    expect(weekStart("2027-01-04")).toBe("2027-01-04");
  });
  it("valida fechas reales", () => {
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("2027-02-28")).toBe(true);
  });
  it("usa la zona horaria de Buenos Aires", () => {
    expect(todayIso(undefined, new Date("2027-01-05T02:00:00Z"))).toBe("2027-01-04");
  });
});

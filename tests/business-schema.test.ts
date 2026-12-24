import { describe, expect, it } from "vitest";
import { businessProfileSchema } from "@/lib/schemas/business";

describe("businessProfileSchema", () => {
  it("completa valores por defecto", () => {
    const profile = businessProfileSchema.parse({
      name: "Mi negocio",
      slug: "mi-negocio",
      languages: ["es"],
      channels: ["instagram"],
    });
    expect(profile.services).toEqual([]);
    expect(profile.contact.email).toBe("");
  });

  it("rechaza slugs con mayúsculas o espacios e idiomas no soportados", () => {
    const result = businessProfileSchema.safeParse({
      name: "X",
      slug: "Mi Negocio",
      languages: ["fr"],
      channels: [],
    });
    expect(result.success).toBe(false);
  });
});

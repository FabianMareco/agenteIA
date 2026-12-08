import { describe, expect, it } from "vitest";
import { DEMO_BUSINESSES } from "@/lib/demo/data";
import { businessProfileSchema } from "@/lib/schemas/business";
import { POST_FORMATS } from "@/lib/constants";

describe("datos de la demo", () => {
  it("son tres negocios marcados como demo, con perfiles válidos", () => {
    expect(DEMO_BUSINESSES).toHaveLength(3);
    for (const demo of DEMO_BUSINESSES) {
      const profile = businessProfileSchema.parse(demo.profile);
      expect(profile.name).toContain("(demo)");
      expect(profile.slug.startsWith("demo-")).toBe(true);
    }
  });

  it("las personas y los casos están marcados como ficticios, y los emails no son reales", () => {
    for (const demo of DEMO_BUSINESSES) {
      for (const lead of demo.leads) {
        expect(lead.name).toContain("(ficticio)");
        expect(lead.email.endsWith(".test")).toBe(true);
      }
      for (const c of demo.profile.cases ?? []) expect(c.title).toContain("ficticio");
    }
  });

  it("solo recomiendan y cotizan servicios del perfil", () => {
    for (const demo of DEMO_BUSINESSES) {
      const ids = new Set((demo.profile.services ?? []).map((s) => s.id));
      for (const lead of demo.leads) {
        lead.diagnosis?.recommendedServices.forEach((s) => expect(ids.has(s.serviceId)).toBe(true));
        lead.proposal?.items.forEach((i) => expect(ids.has(i.serviceId)).toBe(true));
      }
    }
  });

  it("usan formatos y redes válidos", () => {
    for (const demo of DEMO_BUSINESSES) {
      for (const post of demo.posts) {
        expect(POST_FORMATS).toContain(post.format);
        expect(demo.profile.channels).toContain(post.channel);
      }
    }
  });
});

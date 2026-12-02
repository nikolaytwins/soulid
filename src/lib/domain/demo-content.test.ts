import { describe, expect, it } from "vitest";
import { SPHERE_IDS, SPHERE_POINT_IDS } from "@/lib/engine";
import { buildDemoInterpretation, demoPointKind, demoPointLabel, demoSphereName } from "./demo-content";

const ROLE = {
  ancestral_program: { ru: "Родовая программа", en: "Ancestral program", ar: "برنامج الأسلاف" },
  fatal_error: { ru: "Роковая ошибка", en: "Fatal error", ar: "الخطأ القدري" },
  apex: { ru: "Основной аркан сферы", en: "Primary arcana of the sphere", ar: "أركان المجال الأساسي" },
  birth_month: { ru: "Месяц рождения", en: "Month of birth", ar: "شهر الميلاد" },
  past_life: { ru: "Аркан сферы", en: "Sphere arcana", ar: "أركان المجال" },
  soul_mission: { ru: "Миссия души", en: "Soul mission", ar: "مهمة الروح" }
} as const;

describe("demo placeholders follow the actual point type", () => {
  it("names every slot in all five spheres by its kind", () => {
    for (const sphere of SPHERE_IDS) {
      for (const point of SPHERE_POINT_IDS) {
        const kind = demoPointKind(sphere, point);
        for (const locale of ["ru", "en", "ar"] as const) {
          const label = demoPointLabel(sphere, point, locale);
          const expected = ROLE[kind][locale];
          expect(label, `${sphere}.${point} ${locale}`).toBe(expected);
          const demo = buildDemoInterpretation({ sphere, point, value: 9, locale });
          expect(demo.body).toContain(`«${label}»`);
          expect(demo.title).toMatch(/Отшельник|The Hermit|الناسك/);
          if (kind === "fatal_error") expect(demo.body).not.toContain(ROLE.ancestral_program[locale]);
          if (kind === "ancestral_program") expect(demo.body).not.toContain(ROLE.fatal_error[locale]);
        }
      }
    }
  });

  it("writes a different reading for the same arcana in different spheres", () => {
    const a = buildDemoInterpretation({ sphere: "personality", point: "apex", value: 1, locale: "ru" });
    const b = buildDemoInterpretation({ sphere: "spirituality", point: "apex", value: 1, locale: "ru" });
    expect(a.title).toContain("Маг");
    expect(JSON.parse(a.body).paragraphs[0]).not.toBe(JSON.parse(b.body).paragraphs[0]);
    const money = buildDemoInterpretation({ sphere: "money", point: "apex", value: 1, locale: "ru" });
    expect(money.contentType).toBe("structured");
    expect(JSON.parse(money.body).blocks).toHaveLength(4);
  });

  it("treats fatalError p45 as fatal error", () => {
    expect(demoPointKind("fatalError", "p45")).toBe("fatal_error");
    expect(demoSphereName("fatalError", "ru")).toBe("Роковая ошибка");
    const demo = buildDemoInterpretation({ sphere: "fatalError", point: "p45", value: 9, locale: "ru" });
    expect(demo.body).toContain("Роковая ошибка");
    expect(demo.body).not.toContain("Родовая программа");
  });

  it("keeps child-matrix upbringing copy separate from talent points", () => {
    expect(demoPointKind("childMatrix", "upbringing")).toBe("apex");
    expect(demoPointKind("childMatrix", "apex")).toBe("apex");
    expect(demoPointKind("childMatrix", "innerLeft")).toBe("past_life");
    expect(demoPointLabel("childMatrix", "upbringing", "ru")).toBe("Рекомендация к воспитанию");
    expect(demoPointLabel("childMatrix", "apex", "ru")).toBe(ROLE.apex.ru);
    expect(demoSphereName("childMatrix", "ru")).toBe("Детская матрица");
    const raise = buildDemoInterpretation({ sphere: "childMatrix", point: "upbringing", value: 9, locale: "ru" });
    expect(raise.body).toContain("Рекомендация к воспитанию");
    expect(raise.body).not.toContain("Роковая ошибка");
    expect(raise.body).not.toContain("Родовая программа");
    const talent = buildDemoInterpretation({ sphere: "childMatrix", point: "innerBottom", value: 9, locale: "ru" });
    expect(talent.body).toContain(ROLE.past_life.ru);
    expect(talent.body).not.toContain("Рекомендация к воспитанию");
  });

  it("treats ancestralPrograms bridges as ancestral programs", () => {
    expect(demoPointKind("ancestralPrograms", "p12")).toBe("ancestral_program");
    expect(demoPointKind("ancestralPrograms", "p51")).toBe("ancestral_program");
    expect(demoSphereName("ancestralPrograms", "ru")).toBe("Родовые программы");
    const demo = buildDemoInterpretation({ sphere: "ancestralPrograms", point: "p12", value: 9, locale: "ru" });
    expect(demo.body).toContain("Родовая программа");
    expect(demo.body).not.toContain("Роковая ошибка");
  });

  it("marks only p45 bases as fatal error; other bases ancestral; bottom inner ordinary", () => {
    expect(demoPointKind("health", "leftBase")).toBe("fatal_error");
    expect(demoPointKind("relationships", "rightBase")).toBe("fatal_error");
    expect(demoPointKind("health", "rightBase")).toBe("ancestral_program");
    expect(demoPointKind("relationships", "leftBase")).toBe("ancestral_program");
    for (const sphere of ["personality", "spirituality", "money"] as const) {
      expect(demoPointKind(sphere, "leftBase")).toBe("ancestral_program");
      expect(demoPointKind(sphere, "rightBase")).toBe("ancestral_program");
    }
    expect(demoPointKind("spirituality", "apex")).toBe("birth_month");
    expect(demoPointKind("personality", "apex")).toBe("apex");
    for (const sphere of SPHERE_IDS) {
      expect(demoPointKind(sphere, "innerBottom")).toBe("past_life");
    }

    for (const locale of ["ru", "en", "ar"] as const) {
      expect(demoPointLabel("health", "leftBase", locale)).toBe(ROLE.fatal_error[locale]);
      expect(demoPointLabel("relationships", "rightBase", locale)).toBe(ROLE.fatal_error[locale]);
      expect(demoPointLabel("personality", "leftBase", locale)).toBe(ROLE.ancestral_program[locale]);
      expect(demoPointLabel("personality", "rightBase", locale)).toBe(ROLE.ancestral_program[locale]);
      expect(demoPointLabel("spirituality", "apex", locale)).toBe(ROLE.birth_month[locale]);
      expect(demoPointLabel("money", "apex", locale)).toBe(ROLE.apex[locale]);

      const fatal = buildDemoInterpretation({ sphere: "health", point: "leftBase", value: 9, locale });
      expect(fatal.body).toContain(ROLE.fatal_error[locale]);
      expect(fatal.body).not.toContain(ROLE.ancestral_program[locale]);

      const ancestral = buildDemoInterpretation({ sphere: "personality", point: "leftBase", value: 9, locale });
      expect(ancestral.body).toContain(ROLE.ancestral_program[locale]);
      expect(ancestral.body).not.toContain(ROLE.fatal_error[locale]);
    }
  });
});

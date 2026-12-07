import { describe, expect, it } from "vitest";
import { contentParagraphs, isMeaningfulContent, isTemplateText, readingText, type ContentBlock } from "./content";

describe("hover intro content", () => {
  it("treats empty demo slots as missing", () => {
    const empty: ContentBlock = { type: "plain", title: "", paragraphs: [""], isDemo: true };
    expect(isMeaningfulContent(empty)).toBe(false);
    expect(isMeaningfulContent(null)).toBe(false);
  });

  it("accepts a title-only or body-only explanation", () => {
    expect(
      isMeaningfulContent({ type: "plain", title: "Родовая программа", paragraphs: [""], isDemo: false })
    ).toBe(true);
    expect(
      isMeaningfulContent({
        type: "plain",
        title: "",
        paragraphs: ["Это родовая программа: узор семьи, который повторяется."],
        isDemo: false
      })
    ).toBe(true);
  });

  it("flattens paragraphs for the hover card", () => {
    expect(
      contentParagraphs({
        type: "plain",
        title: "Роковая ошибка",
        lead: "Коротко.",
        paragraphs: ["Вот что это такое."],
        isDemo: false
      })
    ).toEqual(["Коротко.", "Вот что это такое."]);
  });

  it("joins money-style blocks into one replaceable article", () => {
    expect(
      readingText({
        type: "structured",
        title: "Реализация",
        blocks: [
          { mark: "•", label: "Талант", text: "Первый абзац." },
          { mark: "•", label: "Проявление в плюсе", text: "Второй абзац." }
        ],
        isDemo: false
      })
    ).toBe("Талант\nПервый абзац.\n\nПроявление в плюсе\nВторой абзац.");
    expect(
      readingText({
        type: "plain",
        title: "Реализация",
        paragraphs: ["Первый абзац.", "Второй абзац."],
        isDemo: false
      })
    ).toBe("Первый абзац.\n\nВторой абзац.");
  });
});

describe("template readings", () => {
  it("spots the built-in sample text and leaves real readings alone", () => {
    expect(
      isTemplateText(
        "Для близости, договора и чужого края число 3 в точке «Основной аркан сферы» отвечает на вопрос, как вы встречаете другого человека. Это опорный тон сферы: от него читаются остальные грани."
      )
    ).toBe(true);
    expect(isTemplateText("Тень «Маг» в этой сфере: распыление. Деньги и результат начинают служить позе, а не задаче.")).toBe(true);
    expect(
      isTemplateText(
        "Человек быстрее других. 11 аркан – это про то, что в человеке очень много сил. Это прекрасные спортсмены и целители."
      )
    ).toBe(false);
  });
});

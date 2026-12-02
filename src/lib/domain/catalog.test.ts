import { describe, expect, it } from "vitest";
import { extraSpherePricesFromTemplate, resolveProductMoney } from "./catalog";

describe("extraSpherePricesFromTemplate", () => {
  it("copies USD-only amounts without inventing RUB", () => {
    expect(extraSpherePricesFromTemplate({ priceAmount: 0, priceAmountUsd: 2500 })).toEqual({
      priceAmount: 0,
      priceAmountUsd: 2500
    });
  });

  it("copies both amounts when the template has both", () => {
    expect(extraSpherePricesFromTemplate({ priceAmount: 249000, priceAmountUsd: 2500 })).toEqual({
      priceAmount: 249000,
      priceAmountUsd: 2500
    });
  });

  it("falls back only when both sides are empty", () => {
    expect(extraSpherePricesFromTemplate(null)).toEqual({ priceAmount: 249000, priceAmountUsd: 2500 });
    expect(extraSpherePricesFromTemplate({ priceAmount: 0, priceAmountUsd: 0 })).toEqual({
      priceAmount: 249000,
      priceAmountUsd: 2500
    });
  });
});

describe("resolveProductMoney", () => {
  it("uses USD on ru locale when RUB is empty", () => {
    expect(resolveProductMoney({ priceAmount: 0, priceAmountUsd: 2500 }, "ru")).toEqual({
      amount: 2500,
      currency: "USD"
    });
  });
});

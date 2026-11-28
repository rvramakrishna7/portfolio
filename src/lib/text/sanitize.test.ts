import { describe, it, expect } from "vitest";
import { cleanText, safeSlice, deepClean } from "./sanitize";

describe("Text and Unicode Sanitization (src/lib/text/sanitize.ts)", () => {
  it("safeSlice never slices a surrogate pair (emoji) in half", () => {
    // 🔥 is surrogate pair \uD83D\uDD25 (length 2)
    const base = "a".repeat(79) + "🔥"; // 79 + 2 = 81 code units
    expect(base.length).toBe(81);

    // Slicing at 80 cuts right between the high and low surrogate
    const sliced = safeSlice(base, 80);
    expect(sliced.length).toBe(79);
    expect(sliced).toBe("a".repeat(79));

    // Slicing at 81 includes the full emoji
    const full = safeSlice(base, 81);
    expect(full.length).toBe(81);
    expect(full).toBe("a".repeat(79) + "🔥");
  });

  it("safeSlice handles emojis at 7999 / 8000 boundary", () => {
    const text = "x".repeat(7999) + "🚀" + "more text";
    const sliced = safeSlice(text, 8000);
    expect(sliced.length).toBe(7999);
    expect(sliced).toBe("x".repeat(7999));
  });

  it("cleanText removes lone surrogates and NUL bytes", () => {
    const loneHigh = "hello\uD83Dworld";
    const cleaned = cleanText(loneHigh);
    // JSON.stringify of cleaned string must have no lone surrogates
    const json = JSON.stringify(cleaned);
    // Check with regex that no lone \ud800-\udfff exists in json
    expect(json).not.toMatch(/\\ud[89ab][0-9a-f]{2}(?!\\ud[c-f][0-9a-f]{2})/i);
    expect(json).not.toMatch(/(?<!\\ud[89ab][0-9a-f]{2})\\ud[c-f][0-9a-f]{2}/i);

    const withNul = "bad\0string\0here";
    expect(cleanText(withNul)).toBe("badstringhere");
  });

  it("deepClean cleans all keys and nested string values in an object", () => {
    const dirty = {
      ["key\0one"]: "value\0with\0nuls",
      nested: {
        surrogate: "cut\uD83Dhere",
        list: ["item\0a", { deep: "text\u2028newline" }],
      },
    };

    const cleaned = deepClean(dirty) as Record<string, unknown>;
    expect(JSON.stringify(cleaned)).not.toContain("\0");
    expect(cleaned["keyone"]).toBe("valuewithnuls");
    const nested = cleaned.nested as { list: Array<string | { deep: string }> };
    expect(nested.list[0]).toBe("itema");
    expect((nested.list[1] as { deep: string }).deep).toBe("text\nnewline");
  });
});

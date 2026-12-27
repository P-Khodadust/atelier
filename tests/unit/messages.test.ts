import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

function keys(value: object, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" ? keys(child, `${prefix}${key}.`) : `${prefix}${key}`,
  );
}

it("has the same texts in English and German", () => {
  expect(keys(de)).toEqual(keys(en));
});

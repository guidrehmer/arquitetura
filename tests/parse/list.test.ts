import { describe, it, expect } from "vitest";
import { toList } from "@/lib/parse/list";

describe("toList", () => {
  it("remove marcadores -, * e •", () => {
    expect(toList("- a\n* b\n• c")).toEqual(["a", "b", "c"]);
  });

  it("ignora linhas vazias", () => {
    expect(toList("- a\n\n   \n- b")).toEqual(["a", "b"]);
  });

  it("retorna [] para undefined", () => {
    expect(toList(undefined)).toEqual([]);
  });

  it("mantém linha sem marcador", () => {
    expect(toList("sem marcador\n- com")).toEqual(["sem marcador", "com"]);
  });
});

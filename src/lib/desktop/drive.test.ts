import { describe, expect, test } from "vitest";
import { afterStep, canInsert, resume } from "./drive";

describe("drive de disquete A:", () => {
  test("com o PC ligado, o disquete entra e vai direto para a leitura", () => {
    expect(afterStep("inserting", true)).toBe("reading");
  });

  test("com o PC desligado, o disquete entra e espera o sistema subir", () => {
    expect(afterStep("inserting", false)).toBe("waiting");
  });

  test("depois de ler, o disquete fica no drive", () => {
    expect(afterStep("reading", true)).toBe("inserted");
  });

  test("ejetar tira o disquete do drive", () => {
    expect(afterStep("ejecting", true)).toBeNull();
  });

  test("disquete parado no drive não tem próxima etapa", () => {
    expect(afterStep("inserted", true)).toBe("inserted");
    expect(afterStep("waiting", false)).toBe("waiting");
  });

  test("o disquete que esperava é lido quando o sistema liga", () => {
    expect(resume("waiting", true)).toBe("reading");
    expect(resume("waiting", false)).toBe("waiting");
    expect(resume("inserted", true)).toBe("inserted");
  });

  test("só aceita outro disquete com o drive vazio ou parado", () => {
    expect(canInsert(null)).toBe(true);
    expect(canInsert("inserted")).toBe(true);
    expect(canInsert("waiting")).toBe(true);
    expect(canInsert("inserting")).toBe(false);
    expect(canInsert("reading")).toBe(false);
    expect(canInsert("ejecting")).toBe(false);
  });
});

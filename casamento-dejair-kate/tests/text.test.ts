import { describe, expect, it } from "vitest";
import { formatCode, fullNameMatches, normalizeCode, normalizeName } from "@/lib/text";

describe("normalizeName", () => {
  it("remove acentos, caixa e espaços extras", () => {
    expect(normalizeName("  JOÃO   da  Silva ")).toBe("joao da silva");
    expect(normalizeName("D'Ávila-Souza")).toBe("d avila souza");
  });
});

describe("fullNameMatches (busca só pelo nome)", () => {
  const reg = "João da Silva";
  it("exige nome e sobrenome", () => {
    expect(fullNameMatches("Joao Silva", reg)).toBe(true);
    expect(fullNameMatches("JOÃO DA SILVA", reg)).toBe(true);
    expect(fullNameMatches("joao", reg)).toBe(false);
    expect(fullNameMatches("Silva", reg)).toBe(false);
  });
  it("recusa sobrenome ou nome do meio diferentes", () => {
    expect(fullNameMatches("João Pereira", reg)).toBe(false);
    expect(fullNameMatches("João Carlos Silva", reg)).toBe(false);
    expect(fullNameMatches("João Carlos Silva", "João Carlos da Silva")).toBe(true);
  });
  it("aceita nome único quando o cadastro tem uma palavra só", () => {
    expect(fullNameMatches("Cida", "Cida")).toBe(true);
  });
});

describe("códigos", () => {
  it("normaliza o que o convidado digita", () => {
    expect(normalizeCode(" silva-234 ")).toBe("SILVA234");
    expect(formatCode("SILVA234")).toBe("SILV-A234");
  });
});

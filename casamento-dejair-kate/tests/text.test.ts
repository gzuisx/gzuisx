import { describe, expect, it } from "vitest";
import { formatCode, nameMatches, normalizeCode, normalizeName } from "@/lib/text";

describe("normalizeName", () => {
  it("remove acentos, caixa e espaços extras", () => {
    expect(normalizeName("  JOÃO   da  Silva ")).toBe("joao da silva");
    expect(normalizeName("D'Ávila-Souza")).toBe("d avila souza");
  });
});

describe("nameMatches", () => {
  const reg = "João da Silva";
  it("aceita primeiro nome e variações sem acento", () => {
    expect(nameMatches("joao", reg)).toBe(true);
    expect(nameMatches("Joao Silva", reg)).toBe(true);
    expect(nameMatches("JOÃO DA SILVA", reg)).toBe(true);
  });
  it("recusa nomes diferentes", () => {
    expect(nameMatches("Maria", reg)).toBe(false);
    expect(nameMatches("João Pereira", reg)).toBe(false);
    expect(nameMatches("", reg)).toBe(false);
    expect(nameMatches("da", reg)).toBe(false);
  });
});

describe("códigos", () => {
  it("normaliza o que o convidado digita", () => {
    expect(normalizeCode(" silva-234 ")).toBe("SILVA234");
    expect(formatCode("SILVA234")).toBe("SILV-A234");
  });
});

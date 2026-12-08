/** Normaliza nomes para comparação: sem acentos, minúsculo, espaços simples. */
export function normalizeName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-']/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CONNECTORS = new Set(["da", "de", "do", "das", "dos", "e"]);

function tokens(name: string): string[] {
  return normalizeName(name)
    .split(" ")
    .filter((t) => t.length > 0 && !CONNECTORS.has(t));
}

/**
 * O nome digitado "combina" com o nome cadastrado quando o primeiro nome é
 * igual e, se o convidado digitou mais de uma palavra, todas as demais
 * aparecem no nome cadastrado. Assim "joao silva" encontra "João da Silva",
 * mas "joao pereira" não.
 */
export function nameMatches(typed: string, registered: string): boolean {
  const t = tokens(typed);
  const r = tokens(registered);
  if (t.length === 0 || r.length === 0) return false;
  if (t[0] !== r[0]) return false;
  return t.slice(1).every((part) => r.includes(part));
}

/** Código do convite: 8 caracteres, sem letras/números ambíguos (0/O, 1/I). */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

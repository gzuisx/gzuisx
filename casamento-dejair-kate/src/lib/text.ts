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
 * Busca só pelo nome (sem código): exige nome e sobrenome. O primeiro nome e o
 * último sobrenome digitados precisam ser iguais aos cadastrados, e qualquer
 * nome do meio digitado precisa existir no cadastro. Assim "Joao Silva" e
 * "João da Silva" encontram "João da Silva", mas "João" sozinho ou
 * "João Pereira" não.
 */
export function fullNameMatches(typed: string, registered: string): boolean {
  const t = tokens(typed);
  const r = tokens(registered);
  if (t.length === 0 || r.length === 0) return false;
  if (t.length < Math.min(2, r.length)) return false;
  if (t[0] !== r[0] || t[t.length - 1] !== r[r.length - 1]) return false;
  return t.every((part) => r.includes(part));
}

/**
 * Palavras usadas na busca por família: tira "família", conectores e
 * palavras muito curtas. "Família Macárias" → ["macarias"].
 */
export function searchTokens(input: string): string[] {
  return tokens(input).filter((t) => t.length >= 3 && t !== "familia");
}

/**
 * Todas as palavras buscadas aparecem (inteiras) no texto cadastrado.
 * Com surnamesOnly, ignora o primeiro nome (buscar "Maria" não abre convites).
 */
export function containsAllWords(typed: string[], registered: string, surnamesOnly = false): boolean {
  const r = new Set(tokens(registered).slice(surnamesOnly ? 1 : 0));
  return typed.length > 0 && typed.every((t) => r.has(t));
}

/** Código interno do convite (não é mostrado aos convidados): 8 caracteres, sem letras/números ambíguos (0/O, 1/I). */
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

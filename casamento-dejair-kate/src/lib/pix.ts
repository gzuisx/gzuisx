/**
 * Gera o "Pix Copia e Cola" (BR Code estático) seguindo o Manual de Padrões
 * para Iniciação do Pix do Banco Central. Nenhum pagamento passa pelo site:
 * o convidado paga no app do próprio banco.
 */

function field(id: string, value: string): string {
  return id + value.length.toString().padStart(2, "0") + value;
}

function ascii(text: string, max: number): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .,\-@+_*]/g, "")
    .trim()
    .slice(0, max);
}

export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export type PixParams = {
  key: string;
  receiverName: string;
  city: string;
  amount?: number;
  description?: string;
  txid?: string;
};

export function buildPixPayload({ key, receiverName, city, amount, description, txid }: PixParams): string {
  const account =
    field("00", "br.gov.bcb.pix") +
    field("01", key.trim()) +
    (description ? field("02", ascii(description, 40)) : "");
  const txidValue = ascii(txid ?? "***", 25).replace(/[^A-Za-z0-9*]/g, "") || "***";

  const payload =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    (amount && amount > 0 ? field("54", amount.toFixed(2)) : "") +
    field("58", "BR") +
    field("59", ascii(receiverName, 25).toUpperCase()) +
    field("60", ascii(city, 15).toUpperCase()) +
    field("62", field("05", txidValue)) +
    "6304";
  return payload + crc16(payload);
}

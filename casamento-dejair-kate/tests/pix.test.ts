import { describe, expect, it } from "vitest";
import { buildPixPayload, crc16 } from "@/lib/pix";

describe("Pix copia e cola", () => {
  it("calcula o CRC16 do exemplo oficial do Banco Central", () => {
    const body =
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304";
    expect(crc16(body)).toBe("1D3D");
  });

  it("monta payload com valor, nome e cidade normalizados", () => {
    const p = buildPixPayload({ key: "noivos@example.com", receiverName: "Kátia Conceição da Silva Souza", city: "Mauá", amount: 40, description: "Brinde à nossa história" });
    expect(p.startsWith("000201")).toBe(true);
    expect(p).toContain("0014br.gov.bcb.pix0118noivos@example.com");
    expect(p).toContain("540540.00");
    expect(p).toContain("5802BR");
    expect(p).toContain("5925KATIA CONCEICAO DA SILVA");
    expect(p).toContain("6004MAUA");
    expect(p.slice(-4)).toBe(crc16(p.slice(0, -4)));
  });
});

"use client";

import { useState } from "react";
import { api } from "./api";
import { Modal } from "./modal";

type Report = { created: number; people: number; skipped: string[]; errors: string[] };

export function ImportDialog({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api<Report>("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: await file.text(),
      });
      setReport(out);
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao importar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Importar convidados" onClose={onClose}>
      <div className="space-y-4 text-[0.95rem] text-ink-soft">
        <p>
          Envie uma planilha salva como <strong className="text-ink">CSV</strong> (no Excel ou Google Planilhas: Arquivo → Baixar/Salvar como → CSV).
          Cada linha é uma pessoa; linhas com o mesmo nome de <em>convite</em> formam uma família.
        </p>
        <div className="overflow-x-auto border border-ink/10 bg-[#fffaf0] text-[0.82rem]">
          <table className="w-full text-left">
            <thead className="kicker text-[0.6rem] text-papaia-deep">
              <tr>
                {["convite", "nome", "acompanhante", "categoria", "telefone"].map((h) => (
                  <th key={h} className="px-3 py-2 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="text-ink">
              <tr className="border-t border-ink/10"><td className="px-3 py-1.5">Família Silva</td><td className="px-3">João da Silva</td><td className="px-3">não</td><td className="px-3">Amigos</td><td className="px-3">11999999999</td></tr>
              <tr className="border-t border-ink/10"><td className="px-3 py-1.5">Família Silva</td><td className="px-3">Maria da Silva</td><td className="px-3">não</td><td className="px-3" /><td className="px-3" /></tr>
              <tr className="border-t border-ink/10"><td className="px-3 py-1.5">Ana Souza</td><td className="px-3">Ana Souza</td><td className="px-3">não</td><td className="px-3">Trabalho</td><td className="px-3" /></tr>
              <tr className="border-t border-ink/10"><td className="px-3 py-1.5">Ana Souza</td><td className="px-3 text-ink-mute">(vazio)</td><td className="px-3">sim</td><td className="px-3" /><td className="px-3" /></tr>
            </tbody>
          </table>
        </div>
        <p>
          <a href="/modelo-convidados.csv" download className="ink-link font-semibold text-hibisco-deep">Baixar planilha modelo</a>
          <span className="text-ink-mute"> · convites com nome já existente são ignorados para evitar duplicidade.</span>
        </p>

        {!report && (
          <>
            <label className="block">
              <span className="sr-only">Arquivo CSV</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-[0.9rem] file:mr-4 file:border-0 file:bg-ink file:px-4 file:py-2.5 file:font-semibold file:text-paper"
              />
            </label>
            {error && <p role="alert" className="border-l-[3px] border-hibisco bg-blush/60 px-3 py-2 text-ink">{error}</p>}
            <button type="button" disabled={!file || busy} onClick={send} className="btn w-full">
              {busy ? "Importando…" : "Importar"}
            </button>
          </>
        )}

        {report && (
          <div role="status" className="space-y-3 border-t border-dashed border-ink/25 pt-4">
            <p className="font-display text-xl text-ink">
              {report.created} convite{report.created === 1 ? "" : "s"} criado{report.created === 1 ? "" : "s"} ({report.people} pessoa{report.people === 1 ? "" : "s"})
            </p>
            {report.skipped.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-[0.9rem]">{report.skipped.map((s) => <li key={s}>{s}</li>)}</ul>
            )}
            {report.errors.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-[0.9rem] text-hibisco-deep">{report.errors.map((s) => <li key={s}>{s}</li>)}</ul>
            )}
            <button type="button" onClick={onClose} className="btn w-full">Concluir</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

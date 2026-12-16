"use client";

import { wedding, venueFullAddress, coupleNames } from "@/config/wedding";

function icsDate(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Gera um arquivo .ics (funciona no iPhone, Android e computador). */
export function CalendarButton({ className = "" }: { className?: string }) {
  const download = () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Dejair e Kate//Renovacao de votos//PT",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:renovacao-votos-${icsDate(wedding.date.iso)}@dejair-kate`,
      `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(wedding.date.iso)}`,
      `SUMMARY:${wedding.occasion} — ${coupleNames}`,
      `LOCATION:${wedding.venue.name}\\, ${venueFullAddress.replace(/,/g, "\\,")}`,
      `DESCRIPTION:${wedding.anniversaryYears} anos de casamento. Lembre-se de confirmar presença até ${wedding.rsvpDeadline.label}.`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Amanhã: renovação de votos de Dejair & Kate",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "dejair-e-kate-26-03-2027.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <button type="button" onClick={download} className={className}>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
        <rect x="2.5" y="4" width="15" height="13.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M2.5 8.2 H17.5 M6.5 2 V5.5 M13.5 2 V5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="10" cy="12.6" r="1.6" fill="currentColor" />
      </svg>
      Salvar na agenda
    </button>
  );
}

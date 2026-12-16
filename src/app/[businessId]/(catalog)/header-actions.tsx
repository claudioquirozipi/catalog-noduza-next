"use client";

import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { ShareIcon } from "../icons";

// Descripción de la tienda cortada a 2 líneas, con "Ver más" solo si de verdad no entra.
// Una descripción larga empujaba los productos fuera de la primera pantalla del celular.
export function ExpandableDescription({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Se mide con el texto cortado; al cambiar el ancho (girar el celular) se vuelve a medir.
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    // Va sobre la franja del color principal: hereda el color legible sobre ella.
    <div className="mt-1 max-w-2xl">
      <p ref={ref} className={`opacity-85 ${expanded ? "" : "line-clamp-2"}`}>
        {text}
      </p>
      {(overflows || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="mt-0.5 text-sm font-semibold underline underline-offset-2 hover:opacity-80"
        >
          {expanded ? "Ver menos" : "Ver más"}
        </button>
      )}
    </div>
  );
}

// Para que el cliente de la tienda reenvíe el catálogo. En el celular abre el menú de compartir del sistema
// (WhatsApp, Instagram…); en la computadora, donde casi nunca existe, copia el enlace.
export function ShareCatalogButton({ url, businessName }: { url: string; businessName: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    trackEvent("Compartir catálogo", { businessName });
    if (navigator.share) {
      try {
        await navigator.share({ title: businessName, text: `Mira el catálogo de ${businessName}`, url });
      } catch {
        // El usuario cerró el menú de compartir: no es un error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia el enlace del catálogo:", url);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      // Va sobre la franja del color principal.
      className="flex shrink-0 items-center gap-1.5 rounded-full border border-primary-foreground/40 px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-foreground/10"
    >
      <ShareIcon />
      {copied ? "Enlace copiado" : "Compartir"}
    </button>
  );
}

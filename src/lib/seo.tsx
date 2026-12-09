// Ayudas de SEO compartidas por la landing, los catálogos y los productos.

// Google corta la descripción en ~155-160 caracteres: se recorta en una palabra y se agrega "…".
export function clip(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:-]+$/, "")}…`;
}

// Datos estructurados (schema.org) para que Google entienda qué es la página: una tienda, un producto…
// Se escapa "<" para que un texto de la tienda no pueda cerrar el <script> (recomendación de Next).
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

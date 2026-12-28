// Imágenes de Cloudinary a la medida: la tienda sube fotos de varios MB y aquí se piden reducidas al ancho
// que se va a mostrar, en el formato más liviano que entienda el navegador (f_auto) y con compresión automática.
// Usa pocos anchos distintos: Cloudinary genera (y cuenta en el plan) una versión por cada uno.
const CLOUDINARY_ORIGINAL = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

// Una URL que no es de Cloudinary, o que ya trae transformaciones, se devuelve igual.
export function imageAt(url: string, width: number) {
  return url.replace(CLOUDINARY_ORIGINAL, `$1f_auto,q_auto,c_limit,w_${width}/$2`);
}

export function imageSrcSet(url: string, widths: number[]) {
  return CLOUDINARY_ORIGINAL.test(url) ? widths.map((w) => `${imageAt(url, w)} ${w}w`).join(", ") : undefined;
}

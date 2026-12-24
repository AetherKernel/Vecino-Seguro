/**
 * El isotipo oficial, Hexágono Farola (ADR-129). El dibujo sale de los SVG del núcleo de marca, sin
 * redibujar: `globals.css` pone el de fondo oscuro o el de fondo claro según el estilo elegido.
 *
 * Es decorativo: va junto al nombre escrito. `className` da la medida, de 24 px o más, y alrededor
 * queda libre la mitad de su altura.
 */
export function SimboloMarca({ className }: { className: string }) {
  return <span aria-hidden="true" className={`simbolo-marca ${className}`} />;
}

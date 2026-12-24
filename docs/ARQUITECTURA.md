<!-- GENERADO AUTOMATICAMENTE desde src/data/arquitectura.json — no editar a mano. Corre `npm run docs`. -->

# Arquitectura — Vecino Seguro

**Version:** 0.1.0-beta.2 · **Actualizado:** 2026-12-22

Indice de funcionalidades con su codigo y sus tests. El detalle (problema, flujo de un reporte, limites, siguientes pasos) se ve en la pestana Arquitectura de la app, que lee el mismo `src/data/arquitectura.json`. Las decisiones estan en [DECISIONES.md](DECISIONES.md).

## Funcionalidades

| Funcionalidad | Estado | Codigo | Tests |
| --- | --- | --- | --- |
| Interfaz mobile-first `ui` | Listo | `src/app`<br>`src/components` | — |
| Dominio y reglas `dominio` | Listo | `src/lib/tipos.ts`<br>`src/lib/hash.ts`<br>`src/lib/geo.ts`<br>`src/lib/antisybil.ts`<br>`src/lib/categorias.ts`<br>`src/lib/zonas.ts`<br>`src/lib/codificacion.ts` | `src/lib/hash.test.ts`<br>`src/lib/geo.test.ts`<br>`src/lib/antisybil.test.ts`<br>`src/lib/categorias.test.ts`<br>`src/lib/zonas.test.ts`<br>`src/lib/codificacion.test.ts` |
| Estado y persistencia `estado` | Simulado | `src/lib/repositorio.ts`<br>`src/lib/seed.ts`<br>`src/components/proveedores/AppProvider.tsx`<br>`src/lib/flujo-reporte.ts` | — |
| Capa de cadena (Arbitrum) `cadena` | Simulado | `src/lib/chain/types.ts`<br>`src/lib/chain/mock-adapter.ts`<br>`src/lib/chain/arbitrum-adapter.ts`<br>`src/lib/chain/proveedor-inyectado.ts`<br>`src/lib/chain/eventos.ts`<br>`src/lib/chain/redes.ts`<br>`src/lib/chain/abis.ts`<br>`src/components/proveedores/ProveedorPrivy.tsx` | `src/lib/chain/arbitrum-adapter.test.ts`<br>`src/lib/chain/eventos.test.ts` |
| Evidencia (IPFS) `storage` | Simulado | `src/lib/storage/index.ts`<br>`src/lib/imagen.ts` | `src/lib/imagen.test.ts` |
| Puente con la autoridad `escalamiento` | Simulado | `src/app/api/escalamiento/route.ts`<br>`src/components/emergencia/HospitalesCercanos.tsx`<br>`src/lib/hospitales.ts`<br>`src/data/hospitales.json`<br>`scripts/generar-hospitales.mjs`<br>`scripts/correcciones-hospitales.mjs`<br>`src/components/mapa/BotonTrafico.tsx`<br>`src/lib/trafico.ts` | `src/app/api/escalamiento/route.test.ts`<br>`src/lib/hospitales.test.ts`<br>`src/lib/trafico.test.ts` |
| Identidad, acceso y revelación selectiva `identidad` | Simulado | `src/auth.ts`<br>`src/lib/identidad.ts`<br>`src/components/cuenta/AccesoGoogle.tsx`<br>`src/components/cuenta/RevelacionSelectiva.tsx`<br>`src/lib/acceso.ts`<br>`src/lib/vinculo-identidad.ts` | `src/lib/identidad.test.ts`<br>`src/lib/acceso.test.ts`<br>`src/lib/vinculo-identidad.test.ts` |
| Agregado comunitario de sismos `sismos` | Listo | `src/lib/sismos.ts`<br>`src/lib/sismos-oficiales.ts`<br>`src/lib/sismos-repositorio.ts`<br>`src/app/api/sismos/route.ts`<br>`src/components/sismos/AlarmaSismo.tsx`<br>`src/components/sismos/ListaSismos.tsx` | `src/lib/sismos.test.ts`<br>`src/lib/sismos-oficiales.test.ts` |
| Círculo de cuidado `circulo` | Simulado | `src/lib/circulo.ts`<br>`src/lib/circulo-simulacion.ts`<br>`src/components/circulo/PanelCirculo.tsx`<br>`src/lib/circulo-cifrado.ts`<br>`src/lib/circulo-vinculos.ts`<br>`src/lib/circulo-transporte.ts`<br>`src/lib/circulo-repositorio.ts`<br>`src/lib/notificaciones.ts`<br>`public/sw.js`<br>`src/app/api/circulo/[vinculoId]/route.ts` | `src/lib/circulo.test.ts`<br>`src/lib/circulo-vinculos.test.ts`<br>`src/lib/circulo-repositorio.test.ts`<br>`src/lib/notificaciones.test.ts` |
| Despliegue y cabeceras `despliegue` | Listo | `next.config.ts`<br>`vercel.json`<br>`scripts/preflight-env.mjs`<br>`.github/workflows/ci.yml` | — |
| Gobernanza del desarrollo con IA `gobernanza` | Listo | `src/data/decisiones.json`<br>`src/data/arquitectura.json`<br>`scripts/validate-data.mjs`<br>`scripts/generate-docs.mjs` | — |

## Contratos

Paquete aparte en `contracts/` (ver [contracts/README.md](../contracts/README.md)).

| Contrato | Estado | Red |
| --- | --- | --- |
| `ReportRegistry.sol` | Listo | Arbitrum Sepolia — 0x322a2862C2218136124DF6f1d030E9942aBe43Ba (verificado en Arbiscan) |
| `TokenReward.sol` | Listo | Arbitrum Sepolia — 0x6E1B4747913431343196FD1D4b6772c5d43E9Fa5 (verificado en Arbiscan) |
| `IdentityEscrow.sol` | Listo | Arbitrum Sepolia — 0x84F39967863b42D4041988ADc9a88F8D32729eF2 (verificado en Arbiscan) |

# Contratos de Vecino Seguro

`ReportRegistry`, `TokenReward` (ERC-20 `VSG`) e `IdentityEscrow`, con Hardhat 3, viem y OpenZeppelin. Paquete aislado
del frontend: su propio `package.json`, lockfile y `.env`.

| Archivo | Qué es |
|---|---|
| `contracts/*.sol` | Los tres contratos |
| `contracts/*.t.sol` | Tests de Solidity (forge-std) |
| `test/Integracion.ts` | Test de integración con `node:test` y viem |
| `ignition/modules/VecinoSeguro.ts` | Despliegue de los tres en orden (`ReportRegistry` primero) |

## Compilar y probar

```bash
npm ci
npm run compile
npm test            # Solidity + node:test
```

## Desplegar

Con una wallet nueva, sin fondos reales, fondeada desde un faucet:

```bash
cp .env.example .env        # DEPLOYER_PRIVATE_KEY como mínimo
npm run deploy:sepolia      # imprime las tres direcciones
npm run verify:sepolia      # opcional: verifica el código en Arbiscan
```

- `IdentityEscrow` usa la cuenta que despliega como owner y autoridad. Para otra autoridad:
  `--parameters '{"VecinoSeguro":{"autoridad":"0x..."}}'`.
- Las direcciones van a las variables `NEXT_PUBLIC_*` del frontend (`.env.example` de la raíz), junto con
  `NEXT_PUBLIC_REPORT_REGISTRY_DEPLOY_BLOCK`: el bloque de creación de `ReportRegistry`, que se lee en la pestaña
  "Contract Creation" del explorador. Sin él, el índice compartido pagina `getLogs` desde el bloque 0.

## Prueba manual contra un nodo local

Sin gastar ETH de testnet: un nodo que imita el chainId de Arbitrum Sepolia y el adaptador real del frontend.

```bash
npx hardhat node --chain-id 421614                                                          # terminal 1
npx hardhat ignition deploy ignition/modules/VecinoSeguro.ts --network arbitrumLocal        # terminal 2
```

`arbitrumLocal` apunta a `127.0.0.1:8545` con la cuenta #0 pública de Hardhat (nunca usarla en una red real). Con las
direcciones impresas, un test temporal con `vitest` simula `window.ethereum` reenviando cada llamada al nodo, llama a
`crearAdaptadorArbitrum()` y `anclarReporte()`, y lee el evento con `leerReportesDesdeCadena()`. No es parte de la
suite permanente porque necesita el nodo corriendo. Lo que sí es permanente: la matriz de activación por variables de
entorno en `src/lib/chain/index.test.ts` y `src/lib/chain/arbitrum-adapter.test.ts`.

## Trampas conocidas

1. `arbitrumLocal` y `arbitrumSepolia` comparten el chainId 421614, así que Ignition usa la misma carpeta
   `ignition/deployments/chain-421614`. Vaciarla antes de un despliegue real. La carpeta no se versiona.
2. `category` es `uint8` sin validación de rango en el contrato: quien firme por un usuario debe validar 0–2.
3. El `zoneId` on-chain es `keccak256(stringToHex(zonaId))` y el `contentHash` incluye al autor y el timestamp del
   cliente: un relevo debe recibir el hash ya calculado, nunca recalcularlo con su reloj.
4. `corroborate()` no repite el chequeo de 300 m que hace el cliente (límite declarado en `TokenReward.sol`).

## CI

El job "Contratos" de `.github/workflows/ci.yml` corre `npm ci` y `npm test` en esta carpeta, aparte del build del
frontend. Vercel no compila este paquete.

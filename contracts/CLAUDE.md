# contracts/ — instrucciones del paquete

Se suman a las reglas del repositorio en [`../CLAUDE.md`](../CLAUDE.md).

- Proyecto Hardhat 3 + viem aislado: se instala y prueba desde esta carpeta (`npm ci`, `npm test`). Uso, despliegue y
  trampas conocidas: [README.md](README.md).
- Al escribir tests o tocar `hardhat.config.ts`, usar la skill **`hardhat`** (en `.claude/skills/`; la misma copia
  está en `.agents/skills/` para otros agentes).
- Las constantes anti-Sybil y de recompensa duplican a propósito `src/lib/antisybil.ts`: cambiarlas en las dos capas.
  `src/lib/antisybil-contratos.test.ts` falla si divergen.
- Nunca pedir ni escribir claves privadas. `DEPLOYER_PRIVATE_KEY` vive solo en `contracts/.env` (ignorado por git), y
  `ignition/deployments/` no se versiona.
- Docs: Hardhat 3 — https://hardhat.org/llms.txt · viem — https://viem.sh/llms.txt

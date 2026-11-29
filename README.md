# Extraer los datos de una factura con OCR e IA en Next.js

La aplicación de Café Lontra, una cafetería inventada de Vigo, para registrar las facturas que le mandan sus proveedores. Subes el PDF o una foto de la factura, Claude la lee con el SDK oficial de Anthropic y devuelve sus datos validados contra un esquema de Zod, y la aplicación los comprueba con código antes de dejarte guardarla:

- El NIF del emisor y del cliente, con su carácter de control, ya sea un DNI, un NIE o el NIF de una sociedad. Su composición está en los [artículos 19 y 20 del Real Decreto 1065/2007](https://www.boe.es/buscar/act.php?id=BOE-A-2007-15984#a19) y en la [Orden EHA/451/2008](https://www.boe.es/buscar/act.php?id=BOE-A-2008-3580).
- Que la factura vaya a nombre de la cafetería.
- Que cada línea sea la cantidad por el precio, que las líneas sumen la base imponible, que el IVA sea uno de los tipos vigentes ([artículos 90](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a90) y [91](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91) de la Ley del IVA) y cuadre con la base, y que la base más el IVA sea el total.
- Que las fechas existan y no sean posteriores a hoy.
- Que no esté ya guardada otra factura con el mismo número del mismo emisor.

Las comprobaciones son funciones puras de TypeScript, así que se ejecutan en el navegador mientras alguien corrige un campo y otra vez en el servidor al guardar. Lo que no cuadra sale en rojo, con el documento al lado, y no se puede guardar hasta que se corrige. El modelo lee y el código decide: el prompt le pide copiar cada dato tal como aparece, aunque esté mal.

Está hecho con Next.js 16, con el App Router, Server Actions y Cache Components, React 19, Tailwind 4, Prisma 7 sobre SQLite y Zod 4. La llamada a Claude usa [`@anthropic-ai/sdk`](https://github.com/anthropics/anthropic-sdk-typescript) con `messages.parse()` y las [salidas estructuradas](https://platform.claude.com/docs/en/build-with-claude/structured-outputs).

El tutorial completo, paso a paso, está en Neoguias: [Cómo extraer los datos de una factura con OCR e IA en Next.js](https://www.neoguias.com/extraer-datos-facturas-ia-nextjs/).

## Cómo arrancarlo

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npm run dev
```

Pon tu clave de la API de Anthropic en `ANTHROPIC_API_KEY`, dentro de `.env`, y abre `http://localhost:3000`. El modelo es `claude-haiku-5-5`; puedes cambiarlo con `INVOICES_MODEL`. Los documentos subidos se guardan en `storage/invoices`, fuera de `public`.

Para leer una factura desde la consola, sin pasar por la aplicación, y ver lo que devuelve Claude y lo que cuesta:

```bash
npm run read samples/limpezas-ria.pdf
```

Los tests no llaman a la API: sustituyen el SDK por un cliente falso con Vitest. Usan su propia base de datos, que se crea de cero antes de ejecutarlos:

```bash
npm test
```

Requiere Node 22 o superior.

## Facturas de ejemplo

En [`samples`](samples) hay cuatro facturas inventadas, igual que las empresas y las personas que aparecen en ellas. Tres son PDF y la cuarta es una foto con ruido, girada y con una arruga. La de Limpezas Ría lleva a propósito un NIF con el carácter de control equivocado, para ver cómo lo detecta la revisión.

Con esas cuatro facturas, Claude Haiku 5.5 leyó bien los 100 campos en dos pasadas seguidas. Cada PDF gastó unos 4.700 tokens de entrada, unos 0,06 céntimos de dólar, y la foto unos 6.300, una décima de céntimo.

## Dónde está cada cosa

- [`lib/extractor.ts`](lib/extractor.ts): la llamada a Claude, con el PDF como documento o la foto como imagen, el prompt y el precio de cada modelo.
- [`lib/schema.ts`](lib/schema.ts): el esquema de Zod de la respuesta.
- [`lib/validator.ts`](lib/validator.ts): las comprobaciones de los NIF, las fechas y las cuentas.
- [`lib/tax-id.ts`](lib/tax-id.ts) y [`lib/amount.ts`](lib/amount.ts): el carácter de control de los NIF y los importes escritos con coma decimal.
- [`lib/invoices.ts`](lib/invoices.ts): el paso de la respuesta al formulario, la comprobación de duplicados y el guardado en céntimos, con los campos que corrigió una persona.
- [`app/actions.ts`](app/actions.ts): las Server Actions para leer, guardar y descartar una factura.
- [`app/facturas/[id]`](app/facturas/[id]): la pantalla de revisión, su formulario y la ruta que sirve el documento.
- [`scripts/read.mts`](scripts/read.mts): la lectura de una factura desde la consola.
- [`prisma/schema.prisma`](prisma/schema.prisma): las facturas y sus líneas.
- [`tests`](tests): los NIF, los importes, las comprobaciones, el lector con el SDK simulado y el guardado.

## Aviso

Es un ejemplo para aprender. Solo admite facturas con un único tipo de IVA y NIF españoles, y no contempla retenciones de IRPF, recargo de equivalencia ni facturas rectificativas. Si el error está en la propia factura, lo que toca es pedir al proveedor una rectificativa ([artículo 15 del Real Decreto 1619/2012](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a15)).

## Autor

Creado por [Edu Lázaro](https://edulazaro.com) para [Neoguias](https://www.neoguias.com).

## Licencia

Este ejemplo es software libre con [licencia MIT](LICENSE).

# PaperCost

Aplicación web para la gestión de materiales, productos y costos de emprendimientos papercraft.

## Requisitos
- Node.js compatible con la versión de Vite del proyecto.
- npm.

## Instalación
```bash
npm install
```

Crear `.env.local` en la raíz con las variables de Supabase:
```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

No subir `.env.local` al repositorio.

## Desarrollo
```bash
npm run dev
```

## Validación
```bash
npm run lint
npx tsc -b
npm run build
```

## Arquitectura
Consultar [ARCHITECTURE.md](./ARCHITECTURE.md).
PaperCost utiliza un monolito modular multiempresa. Los módulos futuros se incorporarán de forma incremental sin introducir microservicios prematuramente.

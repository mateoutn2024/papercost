# PaperCost — arquitectura actual

PaperCost utiliza una arquitectura de monolito modular con React, TypeScript, Vite y Supabase. Cada módulo agrupa sus páginas, componentes y servicios relacionados.

## Estructura implementada

```text
src/
├── app/                 # Composición de la aplicación y dashboard
├── auth/                # Autenticación, sesión y alta del emprendimiento
├── lib/
│   └── supabase/        # Cliente de Supabase
├── modules/
│   ├── materials/       # Catálogo y materiales del emprendimiento
│   └── products/        # Gestión de productos
├── styles/              # Estilos globales
└── main.tsx             # Punto de entrada
```

## Criterios

- No crear módulos, carpetas o archivos vacíos por anticipado.
- Mantener dentro de cada módulo su interfaz, servicios y estilos específicos.
- Mantener autenticación y sesión en `auth/`.
- Centralizar la configuración de Supabase en `lib/supabase/client.ts`.
- Mantener estilos globales en `styles/global.css`; los estilos de pantalla permanecen junto a sus páginas.
- Las tablas privadas deben protegerse mediante RLS y filtrar por `business_id`.
- No duplicar clientes, servicios, tipos ni hojas de estilo.

Los módulos de producción, costeo, precios, reportes y configuración se incorporarán cuando se implementen sus funcionalidades.

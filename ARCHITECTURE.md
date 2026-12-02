# PaperCost — arquitectura actual

PaperCost utiliza una arquitectura de monolito modular con React, TypeScript, Vite y Supabase (PostgreSQL + Auth + RLS + Edge Functions con OpenAI). Cada módulo agrupa sus páginas, servicios y estilos relacionados.

## Estructura implementada

```text
src/
├── app/                 # Shell principal, barra lateral, navegación y composición
├── auth/                # Autenticación, sesión y alta del emprendimiento
├── lib/
│   ├── format.ts        # Formateo de moneda y fechas
│   └── supabase/        # Cliente centralizado de Supabase
├── modules/
│   ├── dashboard/       # Resumen operativo real conectado a Supabase
│   ├── materials/       # Catálogo e insumos del emprendimiento
│   ├── products/        # Gestión de productos y SKUs
│   ├── costing/         # Calculadora de costos (BOM, desperdicio, mano de obra e indirectos)
│   ├── pricing/         # Matriz de precios, márgenes y Asistente IA (OpenAI)
│   ├── production/      # Órdenes y lotes de producción
│   ├── reports/         # Rentabilidad y Consola de Auditoría de Silicio (logs IA)
│   └── settings/        # Parámetros base del emprendimiento y sesión
├── styles/              # Estilos globales
└── main.tsx             # Punto de entrada

supabase/
├── functions/
│   └── ai-cost-advisor/ # Edge Function Deno (OpenAI + OWASP LLM01/API3/API4 + OpenAPI)
└── migrations/          # Esquema multi-tenant PostgreSQL + políticas RLS
```

## Criterios

- Mantener dentro de cada módulo su interfaz, servicios y estilos específicos.
- Mantener autenticación y sesión en `auth/`.
- Centralizar la configuración de Supabase en `lib/supabase/client.ts`.
- Todas las tablas privadas están protegidas mediante RLS y filtran por `business_id`.
- Las llamadas a OpenAI se ejecutan exclusivamente en la Edge Function `ai-cost-advisor` para no exponer secretos en el cliente.

# PaperCost

Aplicación web para la gestión integral de materiales, productos, costeo unitario, producción, precios y auditoría financiera asistida por IA para emprendimientos papercraft.

## Requisitos
- Node.js 20+ y npm.
- Proyecto Supabase (Auth, PostgreSQL con RLS y Edge Functions).
- Clave de GroqCloud (`GROQ_API_KEY`) o OpenAI (`OPENAI_API_KEY`) configurada como secreto en Supabase Edge Functions.

## Instalación
```bash
npm install
```

Crear `.env.local` en la raíz con las variables públicas de Supabase:
```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

No subir `.env.local` al repositorio.

## Base de datos y Edge Function (Supabase)
```bash
npx supabase db push --remote
npx supabase secrets set GROQ_API_KEY=gsk-...
npx supabase functions deploy ai-cost-advisor --no-verify-jwt
```

## Desarrollo y validación
```bash
npm run dev
npm run lint
npx tsc -b
npm run build
```

## Documentación técnica y Entrega 2 UTN
- Arquitectura modular: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Documento completo de Entrega 2: [INFORME_ENTREGA_2_UTN.md](./INFORME_ENTREGA_2_UTN.md)
- Swagger UI interactivo (producción): [swagger.html](./public/swagger.html) y `https://papercost.vercel.app/swagger.html`
- Especificación OpenAPI 3.0: [`public/openapi.json`](./public/openapi.json) y `GET /functions/v1/ai-cost-advisor?spec=openapi`

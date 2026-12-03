# UNIVERSIDAD TECNOLÓGICA NACIONAL · FRBA · CENTRO DE E-LEARNING
## CURSO DE INTELIGENCIA ARTIFICIAL PARA PROGRAMADORES
### TRABAJO DE FIN DE CICLO — ENTREGA 2: APLICACIÓN REAL, REPOSITORIO Y AUDITORÍA DE SILICIO
**Nivel 2: Desarrollo de Software en Co-Work**

---

## PORTADA FORMAL Y FICHA TÉCNICA

| Campo de Ficha Técnica | Especificación del Equipo |
| :--- | :--- |
| **Nombre del Proyecto** | **PaperCost** — Plataforma Multi-tenant de Costeo Unitario, Producción y Estrategia Comercial con IA para Emprendimientos Papercraft |
| **Integrantes y Roles** | **Mateo Gigy Traynor** — Negocio, Lógica, Datos, UX y Cómputo (Desarrollo Full-Stack & Co-Work IA) |
| **Área / Dominio de Aplicación** | Operaciones, Finanzas y Costeo de Manufactura Artesanal (Papercraft) |
| **Organización Destinataria** | **Marmik** *(Emprendimiento artesanal de papercraft beneficiario)* |
| **Resumen Ejecutivo (Abstract)** | Los emprendimientos artesanales de papercraft suelen fijar precios de forma intuitiva, omitiendo desperdicios de cartulina, tiempos reales de corte/armado, desgaste de cuchillas y márgenes netos. **PaperCost** resuelve esta problemática mediante una aplicación web multi-empresa desplegada en la nube que centraliza el inventario de insumos, recetas de materiales (BOM), mano de obra, lotes de producción y rentabilidad unitaria. Sobre esa base transaccional protegida con Row Level Security (RLS) en Supabase PostgreSQL, integra un **Asistente IA de Costeo y Rentabilidad** ejecutado en una Edge Function serverless (Deno) conectada a **GroqCloud (`llama-3.3-70b-versatile`, API OpenAI-compatible)**. El flujo fue construido bajo metodología de Co-Work asistido por IA con historial progresivo de commits en GitHub, controles de ciberseguridad OWASP (prevención de Prompt Injection `LLM01`, resguardo de secretos `API3`, anonimización previa de PII y rate limiting por usuario `API4`) y telemetría persistente de latencia en milisegundos y consumo de tokens. El resultado es una herramienta productiva que reduce el error de cálculo de márgenes, acelera la definición de precios rentables y audita en tiempo real el costo computacional de cada inferencia. |

---

## TABLA OBLIGATORIA DE ACCESO DIRECTO

| Recurso Obligatorio | URL / Enlace Directo | Criterio de Auditoría Docente |
| :--- | :--- | :--- |
| **Repositorio de Código (GitHub)** | https://github.com/mateoutn2024/papercost | Historial progresivo de commits reales demostrando el proceso de Co-Work desde la inicialización hasta la integración de IA, telemetría y documentación. |
| **Aplicación en Vivo (Producción)** | https://papercost.vercel.app | Sitio web activo y funcional conectado a Supabase Auth, PostgreSQL RLS y Edge Functions en producción. |
| **Video Demo Demostrativo (Opcional)** | *[No requerido — aplicación activa en vivo en Vercel]* | Máximo 3 minutos. |
| **Consola / Logs / Swagger / Dashboards** | https://papercost.vercel.app/swagger.html | Swagger UI interactivo conectado en vivo a la especificación OpenAPI 3.0 (`https://exrweuxzqhpazltipeev.supabase.co/functions/v1/ai-cost-advisor?spec=openapi`), más consola integrada **Reportes → Consola de Auditoría de Silicio** dentro de la app. |

---

## SECCIÓN 1 · ARQUITECTURA TÉCNICA DEFINITIVA Y MODELO UML

### 1.1 Diagrama de Arquitectura Completo

```mermaid
flowchart LR
    U["Usuario / Emprendedor (Navegador)"] -->|"HTTPS · React 19 + Vite"| FE["Frontend SPA en Vercel"]
    FE -->|"Supabase Auth (JWT)"| AUTH["Supabase Auth"]
    FE -->|"PostgREST + JWT (RLS por business_id)"| DB[("Supabase PostgreSQL 17")]
    FE -->|"POST /functions/v1/ai-cost-advisor + Bearer JWT"| EF["Supabase Edge Function (Deno Runtime)"]

    subgraph SEC["Capa de Seguridad y Orquestación Serverless"]
        EF -->|"1. Valida JWT y membresía"| DB
        EF -->|"2. Filtro OWASP LLM01 + Redacción PII"| GUARD["Guardrail & Anonimizador"]
        GUARD -->|"3. Chequeo de cuota OWASP API4"| DB
    end

    EF -->|"4. HTTPS + GROQ_API_KEY / OPENAI_API_KEY (Secreto)"| OAI["GroqCloud / OpenAI API (llama-3.3-70b-versatile)"]
    OAI -->|"JSON estructurado + usage tokens"| EF
    EF -->|"5. Persiste traza HTTP/ms/tokens"| DB
    EF -->|"6. HTTP 200 + análisis + telemetría"| FE
```

### 1.2 Diagrama UML de Secuencia (Inferencia IA, Serialización y Control de Excepciones)

```mermaid
sequenceDiagram
    autonumber
    actor User as Usuario Autenticado
    participant UI as PricingPage.tsx
    participant Svc as aiAdvisorService.ts
    participant EF as Edge Function ai-cost-advisor
    participant DB as PostgreSQL (RLS / Admin)
    participant OAI as GroqCloud / OpenAI API

    User->>UI: Selecciona acción/producto y presiona "Consultar Asistente IA"
    UI->>Svc: invokeAiCostAdvisor({businessId, productId, action, question, signal})
    Svc->>Svc: validateQuestionBeforeSend() [Nielsen #5 / Guardrail cliente]
    alt Entrada inválida en cliente
        Svc-->>UI: Lanza Error descriptivo (sin consumir tokens)
    else Entrada válida
        Svc->>EF: POST /functions/v1/ai-cost-advisor (Bearer JWT + JSON)
        EF->>EF: auth.getUser() & verifica membresía en business_members
        alt JWT inválido (401) o sin membresía (403)
            EF-->>Svc: HTTP 401 / 403 JSON error
        end
        EF->>EF: detectPromptInjection(question) [OWASP LLM01]
        alt Patrón malicioso detectado
            EF->>DB: INSERT ai_inference_logs (http_status=400, prompt_injection_blocked=true)
            EF-->>Svc: HTTP 400 + mensaje seguro
        end
        EF->>DB: COUNT ai_inference_logs (últimos 60s y 24h) [OWASP API4]
        alt Cuota superada (>=6/min o >=60/día)
            EF->>DB: INSERT ai_inference_logs (http_status=429)
            EF-->>Svc: HTTP 429 + Retry-After: 60
        end
        EF->>DB: SELECT business_materials, products, product_cost_profiles, product_materials
        EF->>EF: redactPii() y construye businessAlias anonimizado [GDPR]
        EF->>OAI: POST /chat/completions (model=llama-3.3-70b-versatile, response_format=json_object)
        alt Error upstream OpenAI
            EF->>DB: INSERT ai_inference_logs (http_status=502)
            EF-->>Svc: HTTP 502 error amigable
        else Respuesta exitosa
            OAI-->>EF: JSON análisis + usage {prompt_tokens, completion_tokens, total_tokens}
            EF->>DB: INSERT ai_inference_logs (http_status=200, latency_ms, tokens, payload)
            EF-->>Svc: HTTP 200 { ok: true, analysis, telemetry }
            Svc-->>UI: Renderiza diagnóstico, precio sugerido y badge de telemetría
        end
    end
```

---

## SECCIÓN 2 · STACK TECNOLÓGICO JUSTIFICADO

| Componente | Tecnología Seleccionada | Justificación Técnica (Por qué esta y no otra) |
| :--- | :--- | :--- |
| **Frontend** | **React 19 + TypeScript + Vite** | Permite modularidad estricta por dominio (`materials`, `products`, `costing`, `pricing`, `production`, `reports`, `settings`), tipado estático de contratos con Supabase y tiempos de build sub-2s frente a frameworks más pesados como Angular o Next.js SSR innecesarios para un tablero autenticado SPA. |
| **Backend** | **Supabase Edge Functions (Deno / TypeScript) + PostgREST** | Ejecuta la lógica sensible de IA cerca de la base de datos sin mantener un servidor Node/Python encendido 24/7. Ofrece aislamiento por request, verificación JWT integrada y latencia baja hacia la API de OpenAI sin costos fijos de infraestructura. |
| **Base de Datos** | **Supabase PostgreSQL 17 con RLS** | Garantiza integridad referencial y transacciones ACID para recetas de insumos (`product_materials`), perfiles de costo (`product_cost_profiles`), órdenes de producción (`production_orders`) y logs de auditoría (`ai_inference_logs`). El aislamiento multi-empresa (`is_business_member` y `has_business_role`) reside en el motor SQL, evitando fugas entre tenants frente a soluciones NoSQL sin RLS nativo. |
| **Modelo de IA** | **GroqCloud (`llama-3.3-70b-versatile` / `openai/gpt-oss-20b`) — OpenAI-compatible** | Proporciona inferencia de baja latencia, soporte de salida JSON, ventana amplia de contexto y capa gratuita ideal para PyMEs. La Edge Function detecta automáticamente claves `GROQ_API_KEY` (`gsk_...`) o `OPENAI_API_KEY` (`gpt-4o-mini`) e implementa descubrimiento y fallback automático de modelos disponibles en la cuenta ante un `404`. |
| **Orquestación** | **Código propio en TypeScript (`fetch` nativo + delimitación XML)** | Se evitó LangChain/LlamaIndex para eliminar dependencias infladas en Deno Edge Runtime, mantener control determinista del prompt, medir latencia real en milisegundos con `performance.now()` y serializar directamente los payloads y tokens en `ai_inference_logs`. |
| **Despliegue / Hosting** | **Vercel (Frontend) + Supabase Cloud (DB, Auth, Edge Functions)** | Integración CI/CD automática con GitHub (`main`), HTTPS administrado, CDN global para estáticos de Vite y tier gratuito/predecible apto para PyMEs y auditoría docente continua. |

---

## SECCIÓN 3 · EVIDENCIA EMPÍRICA DE SILICIO

### 3.1 Capturas de Pantalla del Frontend (Evidencia en Producción)

1. **Pantalla de Login / Acceso (`AuthPage.tsx`) — `https://papercost.vercel.app`:**
   ![Captura 1: Pantalla de Login de PaperCost](./docs/capturas/01-login.png)

2. **Flujo de Interacción Central (`CostingPage.tsx`) — Costeo real de `Papa Noel 80cm` (materiales con 5% de desperdicio, mano de obra, indirectos y packaging):**
   ![Captura 2: Calculadora de costos en PaperCost](./docs/capturas/02-calculadora-costos.png)

3. **Salida Procesada por la IA (`PricingPage.tsx`) — Diagnóstico estructurado (`openai/gpt-oss-20b`), precio sugerido (`$ 47.220,00`), hallazgos, acciones y telemetría (`HTTP 200 · 3479 ms · 1134 tokens`):**
   ![Captura 3: Respuesta del Asistente IA en Precios y rentabilidad](./docs/capturas/03-salida-ia-precios.jpg)

4. **Consola de Auditoría de Silicio (`ReportsPage.tsx`) — Logs de producción persistidos en `ai_inference_logs` con HTTP status, latencia en ms, tokens e inspector JSON:**
   ![Captura 4: Reportes y Consola de Auditoría de Silicio](./docs/capturas/04-reportes-silicio.png)

5. **Documentación Interactiva Swagger UI — `https://papercost.vercel.app/swagger.html` consumiendo `?spec=openapi` con HTTP 200:**
   ![Captura 5: Swagger UI de PaperCost AI Cost Advisor](./docs/capturas/05-swagger-ui.png)

### 3.2 Trazas de Terminal y Logs de Producción (Ejecución Real Verificada)

La Edge Function `supabase/functions/ai-cost-advisor/index.ts` emite trazas estructuradas JSON hacia los logs de Supabase Edge Functions y persiste cada ejecución en la tabla `public.ai_inference_logs`, inspeccionable en vivo desde **Reportes → Consola de Auditoría de Silicio**.

Traza real capturada de producción (`id: b792c738-2e1e-4f28-b041-bac4a78635f7` sobre el emprendimiento **Marmik**):

```json
{
  "timestamp": "2026-12-02T19:07:56.427104+00:00",
  "endpoint": "/functions/v1/ai-cost-advisor",
  "httpStatus": 200,
  "model": "openai/gpt-oss-20b",
  "latencyMs": 3479,
  "tokens": {
    "prompt": 506,
    "completion": 628,
    "total": 1134
  },
  "estimatedCostUsd": 0.000453,
  "promptInjectionBlocked": false,
  "requestPayload": {
    "action": "pricing_strategy",
    "currency": "ARS",
    "businessAlias": "Emprendimiento-db4ea1",
    "questionPreview": "Sugerí una estrategia de precios y margen recomendado según los costos reales.",
    "productsAnalyzed": 1,
    "materialsAnalyzed": 1,
    "hasSelectedProduct": true
  },
  "responseSummary": "Margen 50% alcanzado, mantener precio"
}
```

---

## SECCIÓN 4 · EVALUACIÓN UX/UI Y HEURÍSTICAS DE NIELSEN

| Heurística de Nielsen | ¿Cumple? | Evidencia en el Sistema |
| :--- | :--- | :--- |
| **1. Visibilidad del estado del sistema** | **Sí** | En `PricingPage.tsx`, al consultar la IA se muestra un indicador de carga animado (`"Analizando estructura de costos con OpenAI..."`) y al finalizar se exhibe un badge de telemetría (`HTTP 200 · ms · tokens · modelo`). En `CostingPage.tsx` y `ProductionPage.tsx` se informan estados de guardado y alertas de confirmación. |
| **2. Coincidencia con el mundo real** | **Sí** | Toda la interfaz utiliza vocabulario específico del taller papercraft y finanzas PyME (`"Insumos"`, `"Desperdicio %"`, `"Mano de obra"`, `"Costo unitario total"`, `"Margen objetivo"`). Los errores HTTP (`400`, `429`, `502`) se traducen en `aiAdvisorService.ts` y nunca filtran trazas crudas de PostgreSQL o Deno al usuario. |
| **3. Control y libertad del usuario** | **Sí** | `PricingPage.tsx` implementa un `AbortController` vinculado al botón **"Cancelar"** para interrumpir una inferencia en curso, además de **"Limpiar resultado"** y edición reversible de precios sugeridos antes de persistir en Supabase. |
| **5. Prevención de errores** | **Sí** | `validateQuestionBeforeSend()` en `aiAdvisorService.ts` valida longitud mínima (6 caracteres), máxima (600 caracteres) y patrones de inyección antes de enviar peticiones a la Edge Function, evitando llamadas inválidas que desperdicien tokens. `CostingPage.tsx` valida cantidades positivas y rangos de desperdicio/margen antes de persistir. |
| **9. Ayuda para reconocer errores** | **Sí** | Ante cuota agotada (`429`), caída del proveedor IA (`502`/`503`), sesión expirada (`401`) o bloqueo de seguridad (`400`), el sistema presenta mensajes claros con el motivo y la acción correctiva sugerida (`role="alert"`). |

### 4.1 Prueba con Usuario Real (Marmik)

Se ejecutó una prueba funcional completa en producción (`https://papercost.vercel.app`) sobre el emprendimiento real **Marmik**:
1. Se cargó el producto **`Papa Noel 80cm` (`PAP-NOE-GRA`)** con su receta (`Papel ilustración mate A4`, 10 hojas con 5% de desperdicio = `$ 1.260,00`), mano de obra (`300 min` a `$ 3.500/h` = `$ 17.500,00`), costos indirectos (`$ 350,00`) y packaging (`$ 4.500,00`), consolidando un **costo unitario total de `$ 23.610,00`**.
2. Al consultar el **Asistente IA** con foco en `Papa Noel 80cm` y margen objetivo del `50%`, el modelo devolvió en **`3.479 ms`** (`1.134` tokens, **HTTP 200**) el diagnóstico *"Margen 50% alcanzado, mantener precio"* con precio sugerido de **`$ 47.220,00`** y observaciones concretas sobre el peso de la mano de obra y los costos indirectos.
3. Durante la evaluación previa al despliegue definitivo, el usuario detectó un error `400 json_validate_failed` de GroqCloud y un `403` de validación de clave heredada; ambos fueron resueltos en la Edge Function y verificados nuevamente en vivo hasta obtener respuestas consistentes `HTTP 200`.

---

## SECCIÓN 5 · LOG DE CIBERSEGURIDAD OWASP

| Riesgo Identificado | Tipo / Estándar | Medida Implementada en Código |
| :--- | :--- | :--- |
| **Inyección de Prompt (Prompt Injection)** | **OWASP LLM01** | Delimitación estricta mediante etiquetas `<business_context>` y `<untrusted_user_input>` en `supabase/functions/ai-cost-advisor/index.ts`; detección de patrones de evasión (`PROMPT_INJECTION_PATTERNS` + `detectPromptInjection`) con rechazo HTTP `400` y registro de auditoría `prompt_injection_blocked = true`, sumado a pre-validación preventiva en `aiAdvisorService.ts`. |
| **Exposición de Secretos y API Keys** | **OWASP API3** | Las claves `GROQ_API_KEY` / `OPENAI_API_KEY` residen exclusivamente en los Secretos de Supabase Edge Functions (`Deno.env.get`). El frontend jamás accede ni contiene claves privadas de inferencia; `.env.local` está excluido en `.gitignore`. |
| **Fuga de Privacidad de Datos** | **GDPR / Privacidad** | Antes de enviar el contexto al proveedor IA, `ai-cost-advisor/index.ts` reemplaza la identidad real del negocio por `businessAlias` (`Emprendimiento-<prefijo>`), omite correo/nombre del usuario y aplica `redactPii()` para enmascarar emails, teléfonos y documentos (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`, `[ID_REDACTED]`). |
| **Denegación de Servicio por Cuota (DoS)** | **OWASP API4** | Rate limiting persistente por `user_id` respaldado en `ai_inference_logs`: máximo 6 consultas por minuto y 60 consultas cada 24 horas. Al exceder el límite, el backend responde HTTP `429` con cabecera `Retry-After: 60` sin invocar al modelo. |
| **Acceso Indebido entre Empresas (BOLA / IDOR)** | **OWASP API1** | Todas las tablas privadas (`business_materials`, `products`, `product_materials`, `product_cost_profiles`, `production_orders`, `ai_inference_logs`) aplican Row Level Security (RLS) con `is_business_member(business_id)` y `has_business_role(...)`, además de verificación explícita de membresía en la Edge Function. |

---

## SECCIÓN 6 · REGISTRO CRÍTICO DE CO-WORK EN EL DESARROLLO

| Herramienta IA | Para qué se utilizó | Evaluación Crítica (Aporte vs. Fallos Corregidos) |
| :--- | :--- | :--- |
| **Antigravity / Gemini** | Diseño de arquitectura modular, migraciones SQL + RLS, Edge Function en Deno, módulos `costing`, `pricing`, `production`, `reports` y documentación técnica. | Gran velocidad para mantener coherencia entre esquema PostgreSQL, políticas RLS y tipos TypeScript; requirió ajustar inferencias de tipos anidados en joins de Supabase (`costingService.ts`) y adaptar efectos de React 19 a la regla estricta `react-hooks/set-state-in-effect` de ESLint 10. |
| **Claude / Cursor / Copilot** | Iteración inicial de vistas de materiales/productos, refactorización de servicios y autocompletado de componentes React. | Aceleró la creación de formularios CRUD y estilos consistentes; fue necesario revisar manualmente permisos `GRANT` en PostgreSQL porque las políticas RLS por sí solas no otorgan privilegios de tabla al rol `authenticated`. |
| **ChatGPT** | Contrastado de fórmulas de costeo/margen y redacción inicial de prompts financieros. | Útil para estructurar la respuesta JSON del asesor; se descartaron dependencias externas innecesarias y se reforzó la validación determinista de porcentajes (`target_margin < 95%`) para evitar divisiones cercanas a cero. |

### Reflexión Obligatoria de Co-Work

La construcción del esquema relacional multi-tenant con políticas RLS, la implementación completa de cinco módulos conectados a Supabase (costeo BOM con desperdicio, matriz de precios, producción, reportes de telemetría y configuración) y el diseño de la Edge Function segura con controles OWASP habrían demorado al menos el triple de tiempo sin Co-Work asistido por IA. Sin embargo, la intervención crítica del programador fue indispensable en tres puntos concretos para evitar fallos en producción: primero, detectar que en Supabase no basta con habilitar RLS sino que se requieren `GRANT` explícitos y funciones `SECURITY DEFINER` (`is_business_member`, `has_business_role`) para evitar recursión o bloqueos silenciosos; segundo, corregir errores de tipado en joins anidados de PostgREST y violaciones de `react-hooks/set-state-in-effect` que hubieran provocado re-renderizados en cascada; y tercero, mover toda llamada a OpenAI fuera del frontend hacia una Edge Function autenticada con `AbortController`, sanitización PII y límites de cuota para impedir la exposición de la API Key y el abuso de tokens.

---

## SECCIÓN 7 · PARTE 2: IA LOCAL EN TU PROYECTO (LLMs / SLMs)

### 1. Sustitución de Componentes (Cloud → SLM Local)
Dentro de PaperCost, las tareas de clasificación de insumos del catálogo general (`materials`), sugerencia de categorías al cargar compras en `MaterialsPage`, redacción de descripciones comerciales para `ProductsPage` y auditorías rápidas de margen sobre un único producto en `product_cost_profiles` podrían resolverse perfectamente con un Small Language Model (SLM) local como **Llama 3.2 (3B)**, **Phi-3 Mini (3.8B)** o **Gemma 2 (2B/9B)** ejecutado vía **Ollama** o **WebGPU** sin consumir tokens en la nube. Al tratarse de entradas acotadas (entre 300 y 900 tokens de contexto tabular JSON) y salidas estructuradas cortas, trasladar esas inferencias frecuentes a un SLM local reduce a cero el costo marginal por consulta y reserva la API cloud (`gpt-4o-mini` o modelos mayores) únicamente para análisis comparativos multi-producto complejos.

### 2. Aporte al Negocio (Offline y Privacidad Total)
Para un emprendimiento papercraft que vende en ferias presenciales, trabaja en talleres con conectividad inestable o maneja recetas propietarias y listas de precios de proveedores locales, operar con inferencia local offline transforma la viabilidad comercial de la solución. Al no depender de internet para consultar estimaciones de costos ni enviar listas de proveedores, márgenes reales y estructura de costos fuera del equipo del emprendedor, se elimina la barrera psicológica y contractual de confidencialidad comercial: los datos financieros estratégicos nunca abandonan la máquina local y la herramienta sigue asistiendo la cotización de pedidos personalizados en cualquier entorno.

### 3. Transformación Profesional del Programador
Gestionar inferencia en hardware propio desplaza al programador desde ser un simple consumidor de endpoints REST hacia comprender la ingeniería de sistemas de IA en el borde. El desarrollador aprende a dimensionar memoria **VRAM** frente a pesos del modelo (por ejemplo, un modelo de 3B-8B parámetros requiere ~2.5 GB a 5.5 GB de VRAM en cuantización **Q4_K_M** en formato **GGUF**), a negociar **cuantización** (Q4 vs Q8) frente a pérdida de precisión numérica en JSON, y a controlar estrictamente el **`context length` (`num_ctx`)** y la memoria del **KV-Cache** para evitar que el sistema caiga en *swapping* hacia RAM/disco y degrade la experiencia interactiva.

### 4. Limitaciones Concretas (Trade-offs)
La adopción de SLMs locales introduce compromisos técnicos claros: primero, la **latencia de generación** en equipos de oficina sin GPU dedicada (solo CPU) puede pasar de ~1 segundo en la nube a 8–20 segundos por respuesta, más un tiempo inicial de carga en memoria (*cold start*); segundo, la **limitación de memoria** restringe el tamaño de ventana útil, obligando a resumir catálogos grandes en lugar de inyectar decenas de tablas completas; y tercero, se observa una **degradación del razonamiento complejo y del seguimiento estricto de esquemas JSON** en modelos por debajo de 4B parámetros cuantizados a 4 bits, lo que exige capas adicionales de validación/reintento (*schema repair*) en el código antes de mostrar precios sugeridos al usuario.

### Entregable Opcional — Consulta Local con Ollama sobre el Modelo de Datos de PaperCost

```bash
ollama run llama3.2:3b "Dado este registro de product_cost_profiles en PaperCost: {product: 'Caja Hexagonal Navideña', calculated_material_cost: 1850, labor_minutes: 35, hourly_rate: 3600, overhead_cost: 300, packaging_cost: 450, target_margin_percent: 40}, calculá el costo unitario total y el precio de venta sugerido en ARS."
```

---

## SECCIÓN 8 · MATRIZ DE EVALUACIÓN Y GUÍA VISUAL

| Criterio Evaluado | Peso | Evidencia en PaperCost |
| :--- | :--- | :--- |
| **App Funcionando y Enlaces Verificables** | 30% | Aplicación modular React + Supabase + Edge Function desplegada y repositorio `mateoutn2024/papercost` con historial progresivo real de commits. |
| **Arquitectura y Stack Técnico Justificado** | 20% | Diagramas Mermaid de Arquitectura y Secuencia UML (Sección 1) + tabla comparativa justificada (Sección 2) + `ARCHITECTURE.md`. |
| **Evaluación UX/UI (Nielsen + Usuarios)** | 20% | 5 heurísticas de Nielsen contrastadas con componentes reales (`PricingPage.tsx`, `aiAdvisorService.ts`, `CostingPage.tsx`). |
| **Reflexión Crítica IA Local (SLMs)** | 20% | Análisis técnico de 4 ejes (sustitución, negocio offline, VRAM/cuantización/contexto y trade-offs) en Sección 7. |
| **Ciberseguridad y Riesgos OWASP** | 10% | 5 controles implementados y verificables en código (`LLM01`, `API3`, `GDPR`, `API4`, `API1/RLS`). |

---

### Guía Visual e Identidad Co-Work (Portada / Anexos)

| Dimensión Visual | Detalle de Especificación |
| :--- | :--- |
| **Perfil y Rango Etario** | Mujer de ~48 años, Lead Backend Engineer con amplia experiencia en infraestructura cloud. |
| **Concepto Pedagógico** | Revisión crítica de logs de producción, telemetría de latencia y CI/CD en un entorno de ingeniería riguroso. |
| **Prompt en Inglés** | `High-end industrial tech photography. A 48-year-old female lead backend engineer with glasses and dark knit sweater, intensely reviewing live server telemetry, Grafana dashboards, and raw terminal execution logs across three high-resolution monitors. The screens display real-time latency graphs, token consumption metrics, and a production CI/CD pipeline exiting with status code 0. Focused, disciplined demeanor of an experienced engineer catching an edge case. Late afternoon low-key office lighting, mechanical keyboard, authentic engineering workstation, shot on Leica SL2, sharp focus, rich contrast, zero cartoonish elements. --ar 16:9` |

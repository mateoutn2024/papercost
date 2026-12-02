# PaperCost — actualización de autenticación y emprendimiento

Esta actualización incorpora:
- Registro e inicio de sesión con Supabase Auth.
- Persistencia de sesión.
- Alta transaccional del emprendimiento y su propietario mediante RPC.
- Protección de la aplicación: sin sesión no se muestra el dashboard.
- Selección automática del primer emprendimiento al que pertenece el usuario.

## Aplicación

1. Descomprimí este proyecto sobre una copia de tu carpeta actual o reemplazá los archivos respetando las rutas.
2. Conservá tu `.env.local` local. No está incluido en este paquete.
3. Confirmá que `.env.local` tenga `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. En la terminal, desde la raíz:
   ```bash
   npx supabase db push --dry-run --remote
   ```
5. Si la salida muestra únicamente la migración `20261202113000_create_business_for_current_user.sql`, aplicala:
   ```bash
   npx supabase db push --remote
   ```
6. Ejecutá:
   ```bash
   npm run lint
   npx tsc -b
   npm run build
   npm run dev
   ```

## Prueba manual

- Registrá una cuenta con un correo al que tengas acceso.
- Si Supabase requiere confirmación de correo, confirmalo desde el mensaje recibido e iniciá sesión.
- Creá el emprendimiento.
- Recargá el navegador: debe conservar la sesión y mostrar el dashboard.
- Cerrá sesión y comprobá que vuelva a la pantalla de acceso.

## Seguridad

La migración crea el emprendimiento y su membresía `owner` dentro de una única transacción y como `SECURITY INVOKER`; por lo tanto, las políticas RLS existentes siguen aplicándose. No usa `service_role` ni agrega permisos públicos.

No se incluye `.env.local`, credenciales, `node_modules`, `dist` ni el estado local de Supabase.

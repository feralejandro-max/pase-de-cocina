# Pase de cocina

Gestión diaria de cocina: previsión, eventos, producción, pedidos, inventario, escandallos, horarios y archivos.

- `index.html`, `app.js`, `nube.js` y `letras/`: la página que se publica con GitHub Pages. Están en la raíz para que la publicación automática de GitHub y la nuestra den el mismo resultado; no quites `.nojekyll`. `config.js` lleva la dirección y la clave **pública** de Supabase.
- `lector.js` y `pdf/`: leen en el navegador los PDF de Opera (Event List Detailed y PKG) con PDF.js 5.4.624 (licencia Apache 2.0). `pruebas/opera.js` lo comprueba con PDF inventados.
- `supabase/migrations/`: tablas, permisos y cubo privado de archivos.
- `supabase/functions/usuarios/`: alta de usuarios y contraseñas nuevas, solo para administradores.
- `pruebas/`: `entorno.sql` y `permisos.sql` comprueban los permisos en un PostgreSQL local; `web.js` recorre la página y `fallos.js` vigila que no vuelvan los fallos corregidos. Necesitan PostgreSQL en el puerto 5544 y PostgREST en el 3055.

Este repositorio no contiene datos. Nunca subas aquí copias de seguridad, documentos ni la clave secreta de Supabase.

## Seguridad

- Los permisos se aplican en la base de datos (`supabase/migrations`), no solo en la página.
- Registro cerrado, verificación en dos pasos, cierre automático en dispositivos compartidos e historial de 90 días.
- La página solo ejecuta código propio y solo se comunica con su proyecto de Supabase.
- `pruebas/seguridad.js` y `pruebas/permisos.sql` lo comprueban.

| Permiso | Alcance |
|---|---|
| Administrador | Todo, también usuarios |
| Jefe de cocina | Todo menos usuarios |
| Cocina | Ve día, producción, productos y fichas; marca tareas. No ve horarios, bajas, pedidos ni proveedores |

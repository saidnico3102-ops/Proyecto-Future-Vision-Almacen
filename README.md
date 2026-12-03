This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev

Open [http://localhost:3001](http://localhost:3001)

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Login simulado

Las cuentas de prueba para acceder a `/login` son:

Correo	
aelm.latino2b@gmail.com	Stock Central
lavado.mejia.alvaro.elias@gmail.com	Stock Central (ADMINISTRADOR)
ana.torres@futurevisions.pe	Recepción
carlos.mendoza@futurevisions.pe	Despachos

## Recuperación de contraseña

El flujo usa enlaces de un solo uso que vencen en 30 minutos. Antes de habilitarlo, ejecuta una vez `database/migrations/20261130_recuperacion_contrasena.sql` en PostgreSQL.

En desarrollo, al solicitar la recuperación el enlace aparece en la terminal donde corre `npm run dev`; así se puede probar con las cuentas de demostración sin una bandeja de correo real. Este enlace de depuración solo se muestra fuera de producción.

Configura estas variables en el entorno local o en Vercel para enviar los correos mediante Resend:

- `APP_URL`: URL pública de la aplicación, por ejemplo `https://tu-dominio.vercel.app`.
- `RESEND_API_KEY`: clave privada de Resend.
- `EMAIL_FROM`: remitente verificado en Resend, por ejemplo `Future Visions <acceso@tu-dominio.pe>`.

No guardes la clave de Resend en el repositorio. En local, configura estas variables en `.env.local`.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

LINK DE LA WEB DESPLEGADA EN VERCEL: https://futurevisionsis.vercel.app/login

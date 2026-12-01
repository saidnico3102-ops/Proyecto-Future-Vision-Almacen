'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { restablecerContrasenaAction } from './actions';

export default function RestablecerForm({ token }: { token: string }) {
  const router = useRouter();
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [completado, setCompletado] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (contrasena !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setCargando(true);
    try {
      const resultado = await restablecerContrasenaAction(token, contrasena);
      if (!resultado.success) {
        setError(resultado.message ?? 'No se pudo cambiar la contraseña.');
        return;
      }
      setCompletado(true);
    } catch {
      setError('No se pudo procesar la solicitud. Inténtalo nuevamente.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 lg:flex lg:bg-white">
      <aside className="relative hidden h-screen w-[30%] flex-none lg:block">
        <Image src="/local-logo.jpeg" alt="Local de Future Visions" fill priority sizes="30vw" className="object-cover object-[center_35%]" />
      </aside>
      <section className="flex min-h-screen flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[420px]">
          <header className="mb-10 flex flex-col items-center text-center">
            <Image src="/logo-future-visions-trim.png" alt="Logo de Future Visions" width={801} height={396} priority className="mb-3 h-auto w-[200px] object-contain sm:w-[230px]" />
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Almacén</p>
          </header>

          {completado ? (
            <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-emerald-700" aria-hidden="true" />
              <h1 className="text-xl font-bold text-slate-950">Contraseña actualizada</h1>
              <p className="mt-2 text-sm text-slate-600">Ya puedes iniciar sesión con tu nueva contraseña.</p>
              <button type="button" onClick={() => router.replace('/login?recuperada=1')} className="mt-6 rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Ir al inicio de sesión</button>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <h1 className="text-2xl font-bold tracking-tight text-slate-950">Crear nueva contraseña</h1>
                <p className="mt-1.5 text-sm text-slate-500">Elige una contraseña de al menos 8 caracteres.</p>
              </div>
              {!token && <p role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Falta el enlace de recuperación. Solicita uno nuevo.</p>}
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="nueva-contrasena" className="mb-1.5 block text-sm font-semibold text-slate-700">Nueva contraseña</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input id="nueva-contrasena" type={mostrar ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={72} required disabled={!token} value={contrasena} onChange={(event) => setContrasena(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-11 text-sm text-slate-900 outline-none transition focus-visible:border-slate-500 focus-visible:ring-4 focus-visible:ring-slate-900/10 disabled:bg-slate-100" />
                    <button type="button" onClick={() => setMostrar((actual) => !actual)} className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-slate-500 transition hover:text-slate-900" aria-label={mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{mostrar ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirmar-contrasena" className="mb-1.5 block text-sm font-semibold text-slate-700">Confirmar contraseña</label>
                  <input id="confirmar-contrasena" type={mostrar ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={72} required disabled={!token} value={confirmacion} onChange={(event) => setConfirmacion(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus-visible:border-slate-500 focus-visible:ring-4 focus-visible:ring-slate-900/10 disabled:bg-slate-100" />
                </div>
                {error && <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}</p>}
                <button type="submit" disabled={cargando || !token} className="flex w-full items-center justify-center gap-2 rounded-lg bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">{cargando ? 'Guardando…' : 'Guardar nueva contraseña'}</button>
              </form>
              <Link href="/login/recuperar" className="mt-7 inline-flex w-full items-center justify-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"><ArrowLeft className="h-4 w-4" />Solicitar otro enlace</Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

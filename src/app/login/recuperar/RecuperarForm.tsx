'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { solicitarRecuperacionAction } from './actions';

export default function RecuperarForm() {
  const [correo, setCorreo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setCargando(true);
    try {
      await solicitarRecuperacionAction(correo);
      setEnviado(true);
    } catch {
      setError('No se pudo procesar la solicitud. Inténtalo nuevamente más tarde.');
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

          {enviado ? (
            <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Mail className="h-5 w-5" /></div>
              <h1 className="text-xl font-bold text-slate-950">Revisa tu correo</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">Si el correo está registrado, recibirás un enlace para crear una nueva contraseña. El enlace vence en 30 minutos.</p>
              <Link href="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-800 transition hover:text-black"><ArrowLeft className="h-4 w-4" />Volver al inicio de sesión</Link>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <h1 className="text-2xl font-bold tracking-tight text-slate-950">Recuperar contraseña</h1>
                <p className="mt-1.5 text-sm leading-6 text-slate-500">Ingresa el correo asociado a tu cuenta y te enviaremos un enlace para restablecerla.</p>
              </div>
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="correo-recuperacion" className="mb-1.5 block text-sm font-semibold text-slate-700">Correo</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input id="correo-recuperacion" type="email" autoComplete="email" required maxLength={254} value={correo} onChange={(event) => setCorreo(event.target.value)} placeholder="tu.correo@futurevisions.pe" className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus-visible:border-slate-500 focus-visible:ring-4 focus-visible:ring-slate-900/10" />
                  </div>
                </div>
                {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">{error}</p>}
                <button type="submit" disabled={cargando} className="flex w-full items-center justify-center gap-2 rounded-lg bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
                  {cargando ? 'Enviando…' : 'Enviar enlace'}<Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
              <Link href="/login" className="mt-7 inline-flex w-full items-center justify-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"><ArrowLeft className="h-4 w-4" />Volver al inicio de sesión</Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

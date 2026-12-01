import type { Metadata } from 'next';
import RecuperarForm from './RecuperarForm';

export const metadata: Metadata = {
  title: 'Recuperar contraseña — Future Visions',
};

export default function RecuperarPage() {
  return <RecuperarForm />;
}

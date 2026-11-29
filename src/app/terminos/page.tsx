import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/Legal";

export const metadata: Metadata = { title: "Términos de uso · Lazo" };
export const viewport: Viewport = { themeColor: "#231612" };

export default function Page() {
  return (
    <LegalPage title="Términos de uso" updated="29 de noviembre de 2026">
      <p>Al crear una cuenta o usar Lazo aceptas estos términos. Si no estás de acuerdo, no uses el servicio.</p>

      <h2>El servicio</h2>
      <p>Lazo permite crear calendarios de regalos digitales (adviento, cumpleaños o fechas especiales) y compartirlos con otra persona, que los abre día a día con un código o un enlace, sin necesidad de cuenta.</p>

      <h2>Tu cuenta</h2>
      <ul>
        <li>Debes ser mayor de 18 años y dar un correo válido.</li>
        <li>Eres responsable de tu contraseña y de la contraseña de edición de tus calendarios. Si la pierdes no podemos recuperarla.</li>
        <li>El plan gratis incluye 1 calendario por cuenta. Podemos ofrecer planes de pago en el futuro.</li>
      </ul>

      <h2>Tu contenido</h2>
      <p>Lo que subes o escribes sigue siendo tuyo. Nos autorizas a almacenarlo y mostrarlo a quien tenga el código o el enlace, solo para prestar el servicio. Declaras que tienes derecho a usarlo (fotos, textos, enlaces) y que no infringe derechos de terceros.</p>

      <h2>Uso no permitido</h2>
      <ul>
        <li>Contenido ilegal, que acose, amenace, discrimine o sea sexualmente explícito, o que involucre a menores de forma inapropiada.</li>
        <li>Suplantar a otras personas, hacer spam o intentar acceder a calendarios o cuentas que no son tuyos.</li>
        <li>Intentar vulnerar, sobrecargar o automatizar abusivamente el servicio.</li>
      </ul>
      <p>Podemos retirar contenido o suspender cuentas que incumplan estas reglas.</p>

      <h2>Enlaces y terceros</h2>
      <p>Los calendarios pueden incluir enlaces a otros sitios. No controlamos ni respondemos por su contenido.</p>

      <h2>Disponibilidad y responsabilidad</h2>
      <p>Hacemos lo posible por que Lazo funcione todo el tiempo, pero se ofrece «tal cual», sin garantía de disponibilidad continua. Guarda copia de lo que sea importante para ti. En la medida que permita la ley, no respondemos por daños indirectos ni por pérdidas derivadas del uso del servicio.</p>

      <h2>Datos personales</h2>
      <p>Tratamos tus datos como explica la <Link href="/privacidad">Política de privacidad</Link>.</p>

      <h2>Cambios y terminación</h2>
      <p>Podemos actualizar estos términos; el uso continuado implica aceptarlos. Puedes dejar de usar Lazo y pedir que borremos tu cuenta cuando quieras.</p>

      <h2>Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de Colombia. Las diferencias se resolverán ante los jueces de Medellín. Contacto: <a href="mailto:jjramzul@gmail.com">jjramzul@gmail.com</a>.</p>
    </LegalPage>
  );
}

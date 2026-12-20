import type { Metadata, Viewport } from "next";
import { LegalPage } from "@/components/Legal";
import { SELLER } from "@/lib/seller";

export const metadata: Metadata = { title: "Política de privacidad · Lazo" };
export const viewport: Viewport = { themeColor: "#231612" };

export default function Page() {
  return (
    <LegalPage title="Política de privacidad" updated="20 de diciembre de 2026">
      <p>Lazo es un servicio para crear calendarios de regalos digitales y el Wrapped (una historia con el año de dos personas) y compartirlos con otra persona. Esta política explica qué datos tratamos, para qué y cuáles son tus derechos, conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013 de Colombia.</p>

      <h2>Responsable</h2>
      <p>{SELLER.name}, persona natural, identificado con {SELLER.id}. Ubicación: {SELLER.address}. Teléfono: {SELLER.phone}. Contacto para cualquier tema de datos: <a href={`mailto:${SELLER.email}`}>{SELLER.email}</a>.</p>

      <h2>Qué datos tratamos</h2>
      <ul>
        <li><b>Quien crea un calendario:</b> correo electrónico, nombre (si entras con Google), tu contraseña de cuenta (la gestiona Supabase Auth y no la vemos) y la contraseña de edición de cada calendario (se guarda cifrada).</li>
        <li><b>Contenido del calendario:</b> títulos, mensajes, fotos, enlaces y preguntas que escribes para los regalos, y los nombres de quien lo envía y quien lo recibe.</li>
        <li><b>Quien recibe un calendario:</b> no necesita cuenta. Si responde, reacciona o juega, guardamos esas respuestas para mostrárselas a quien creó el calendario.</li>
        <li><b>Wrapped:</b> los datos que decides incluir (ver la sección «Wrapped» más abajo).</li>
        <li><b>Compras:</b> si compras un calendario adicional o un Wrapped guardamos el registro de la compra: fecha, monto en dólares y en pesos, tasa de cambio aplicada, cupón usado, estado del pago y tu correo. <b>Los datos de tu tarjeta los recibe directamente Wompi; Lazo no los ve ni los guarda.</b></li>
        <li><b>Preferencias:</b> si aceptas avisos por correo y si aceptas recibir novedades y promociones, junto con la fecha en que lo aceptaste.</li>
        <li><b>Datos técnicos básicos:</b> zona horaria y los registros mínimos que generan los proveedores para que el servicio funcione y sea seguro.</li>
      </ul>

      <h2>Para qué los usamos</h2>
      <ul>
        <li>Crear, mostrar y desbloquear tus regalos en las fechas elegidas.</li>
        <li>Identificarte y proteger tu cuenta.</li>
        <li>Procesar tus pagos, entregarte el cupo, enviarte el comprobante, atender reembolsos y cumplir obligaciones contables y tributarias.</li>
        <li>Avisarte por correo cuando respondan a tus regalos, si lo aceptaste.</li>
        <li>Enviarte novedades y promociones de Lazo, <b>solo si marcaste esa casilla</b>. Es opcional y puedes retirarla cuando quieras.</li>
        <li>Mantener el límite de calendarios por cuenta y evitar abusos.</li>
      </ul>

      <h2>Wrapped</h2>
      <ul>
        <li><b>Tu chat no se sube a Lazo.</b> Si eliges crear el Wrapped desde un chat de WhatsApp exportado, el archivo se lee y se analiza en tu teléfono o computador. No guardamos el archivo ni la conversación completa.</li>
        <li><b>Lo que sí guardamos</b> es solo lo que dejas en tu Wrapped: los nombres, las cifras que decides mostrar, los textos y frases que eliges o escribes, la carta y cualquier pantalla propia que agregues.</li>
        <li><b>Fotos, audio y video:</b> si subes fotos o una carta en audio o video, se guardan en un almacenamiento privado (sin enlace público). Las fotos se reducen de tamaño y pierden sus datos de ubicación antes de subirse. El audio o video de la carta solo se entrega a quien abra el enlace de un Wrapped ya pagado. Las canciones no se guardan en Lazo: solo guardamos el enlace de Spotify o YouTube, y esos servicios reproducen la canción con sus propias condiciones.</li>
        <li><b>Mensajes de otra persona:</b> un chat tiene mensajes de ti y de la otra persona. Las frases que elijas mostrar pueden ser de ella o de él, y quedarán guardadas en tu Wrapped. Elige solo lo que sepas que esa persona estaría de acuerdo en ver; quien crea el Wrapped es responsable de ese contenido.</li>
        <li><b>Enlace privado:</b> al pagar, el Wrapped tiene un enlace largo y difícil de adivinar. Quien lo tenga puede verlo completo, sin cuenta. Antes de pagar, la vista previa es solo tuya y no muestra tus textos íntimos completos. Cada vez que se abre el enlace guardamos el conteo de aperturas, que ves tú; no guardamos quién lo abre.</li>
        <li><b>Eliminar:</b> puedes pedir que borremos un Wrapped o tu cuenta escribiendo al correo de contacto. Al borrarlo, el enlace deja de funcionar.</li>
      </ul>

      <h2>Con quién los compartimos</h2>
      <p>No vendemos tus datos. Usamos proveedores que los procesan por nuestra cuenta: Supabase (base de datos, cuentas y archivos), Google (inicio de sesión, si lo eliges), Brevo (envío de correos), Vercel (alojamiento web) y Wompi (pagos con tarjeta; su tratamiento de datos se rige también por su propia política). Algunos están fuera de Colombia, por lo que tus datos pueden transferirse a otros países.</p>
      <p>Quien tenga el código o el enlace de un calendario puede ver su contenido en las fechas en que se desbloquea. Compártelo solo con la persona a quien va dirigido.</p>

      <h2>Cuánto tiempo los guardamos</h2>
      <p>Mientras tengas tu cuenta o el calendario exista. Los calendarios no caducan. Si pides eliminar tu cuenta o un calendario, lo borramos, salvo lo que la ley nos obligue a conservar: por ejemplo, los registros de compras y comprobantes, que guardamos durante el tiempo que exijan las normas contables y tributarias.</p>

      <h2>Tus derechos</h2>
      <p>Como titular puedes conocer, actualizar y rectificar tus datos, pedir prueba de la autorización, saber cómo los usamos, revocar la autorización y solicitar la supresión de tus datos, y presentar quejas ante la Superintendencia de Industria y Comercio. Escríbenos al correo de contacto y respondemos en los plazos de la ley (10 días hábiles para consultas y 15 para reclamos).</p>

      <h2>Menores de edad</h2>
      <p>Lazo es para personas mayores de 18 años. Quien crea un calendario debe ser mayor de edad. No pedimos datos de menores; si el destinatario es menor, el contenido es responsabilidad de quien lo crea.</p>

      <h2>Seguridad</h2>
      <p>Usamos conexiones cifradas, contraseñas cifradas y control de acceso en la base de datos. Ningún sistema es infalible, pero trabajamos para proteger tu información.</p>

      <h2>Cambios</h2>
      <p>Si cambiamos esta política, actualizaremos la fecha de arriba y, si el cambio es importante, te avisaremos.</p>
    </LegalPage>
  );
}

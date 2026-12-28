import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/Legal";
import { SELLER } from "@/lib/seller";

export const metadata: Metadata = { title: "Términos de uso · Lazo" };
export const viewport: Viewport = { themeColor: "#231612" };

export default function Page() {
  return (
    <LegalPage title="Términos de uso" updated="20 de diciembre de 2026">
      <p>Al crear una cuenta, comprar o usar Lazo aceptas estos términos. Si no estás de acuerdo, no uses el servicio.</p>

      <h2>Quién vende</h2>
      <p>Lazo (tulazo.me) lo ofrece {SELLER.name}, persona natural no responsable del impuesto sobre las ventas (IVA). Ubicación: {SELLER.address}. Teléfono: {SELLER.phone}. Correo: <a href={`mailto:${SELLER.email}`}>{SELLER.email}</a>.</p>

      <h2>El servicio</h2>
      <p>Lazo permite crear calendarios de regalos digitales (adviento, cumpleaños o fechas especiales) y compartirlos con otra persona, que los abre día a día con un código o un enlace, sin necesidad de cuenta. También permite crear un regalo único, que se abre una sola vez. También permite crear un Wrapped: una historia con el año de dos personas, que se comparte con un enlace privado.</p>

      <h2>Tu cuenta</h2>
      <ul>
        <li>Debes ser mayor de 18 años y dar un correo válido.</li>
        <li>Eres responsable de tu contraseña y de la contraseña de edición de tus calendarios. Si la pierdes no podemos recuperarla.</li>
        <li>Cada cuenta incluye una creación gratis: un calendario, un regalo único o un Wrapped, el que elijas. El calendario y el regalo único la usan al crearlos; el Wrapped, al desbloquearlo. Las siguientes se pagan para poder compartirlas.</li>
      </ul>

      <h2>Calendarios adicionales y pagos</h2>
      <ul>
        <li><b>Qué compras:</b> un cupo para crear un calendario adicional en tu cuenta. Es un pago único por calendario, sin suscripción ni renovación automática. El cupo es personal y no se transfiere. El calendario creado con él no caduca. El regalo único funciona igual y tiene su propio precio.</li>
        <li><b>Precio:</b> el precio está en dólares (US$) y lo ves antes de pagar. Como no somos responsables de IVA, no se cobra IVA adicional.</li>
        <li><b>Cómo se cobra:</b> el pago se procesa con tarjeta (Visa, Mastercard o American Express) a través de Wompi, y se cobra en pesos colombianos (COP). Convertimos el precio con la TRM del día más un pequeño margen cambiario (hoy 2 %). El valor exacto en pesos y la tasa aplicada se muestran antes de confirmar. Tu banco puede mostrar el cargo en tu moneda y aplicar sus propias comisiones.</li>
        <li><b>Entrega:</b> cuando el pago se aprueba, el cupo aparece de inmediato en tu cuenta y recibes un comprobante por correo. Ese comprobante no es una factura electrónica.</li>
        <li><b>Cupones y promociones:</b> los cupones de descuento valen para calendarios adicionales y para el Wrapped, tienen las condiciones indicadas al entregarlos, no se acumulan y no se pagan en dinero. Los cupones no se suman a las promociones: se aplica el mayor descuento.</li>
        <li><b>Datos de pago:</b> los de tu tarjeta van directo a Wompi. Lazo no los recibe ni los guarda.</li>
      </ul>

      <h2>Wrapped</h2>
      <ul>
        <li><b>Qué compras:</b> el desbloqueo de un Wrapped que armaste, con su enlace privado y la imagen para compartir. Es un pago único por Wrapped, sin suscripción. No incluye un cupo de calendario. El precio y los medios de pago se muestran antes de pagar.</li>
        <li><b>Vista previa:</b> puedes armar y ver tu Wrapped gratis. Antes de pagar, la vista previa tiene marca de agua y oculta tus textos íntimos; al pagar se muestra completo.</li>
        <li><b>Enlace privado:</b> quien tenga el enlace puede ver tu Wrapped sin cuenta. Compártelo solo con la persona a quien va dirigido; si se lo pasan a otros, no podemos controlarlo.</li>
        <li><b>Fotos, audio, video y canciones:</b> puedes subir fotos y una carta en audio o video (hasta 25 MB por archivo), y agregar canciones con un enlace de Spotify o YouTube. Declaras que tienes derecho a usar ese contenido. La reproducción de las canciones depende de Spotify o YouTube y de sus condiciones (por ejemplo, Spotify puede reproducir solo un fragmento a quien no tenga sesión iniciada).</li>
        <li><b>Tu responsabilidad:</b> al usar un chat de WhatsApp declaras que eres parte de esa conversación y que entiendes que tiene mensajes de otra persona. Eres responsable de lo que decidas incluir en el Wrapped, y aplican las mismas reglas de <i>uso no permitido</i> de más abajo. No subimos ni guardamos tu chat completo; mira la <Link href="/privacidad">Política de privacidad</Link>.</li>
      </ul>

      <h2>Reembolsos y derecho de retracto</h2>
      <ul>
        <li>Puedes pedir el reembolso total de tu compra dentro de los <b>5 días hábiles</b> siguientes al pago, sin dar explicaciones y aunque ya hayas usado el cupo. Es el derecho de retracto del Estatuto del Consumidor (Ley 1480 de 2011) y lo respetamos aunque el servicio empiece de inmediato.</li>
        <li>Para pedirlo escribe a <a href={`mailto:${SELLER.email}`}>{SELLER.email}</a> desde el correo de tu cuenta, con el número del comprobante.</li>
        <li>Devolvemos todo lo pagado, sin descuentos ni retenciones, por el mismo medio de pago y a más tardar en 30 días calendario desde tu solicitud. Se reembolsa el valor cobrado en pesos; el banco puede tardar unos días en reflejarlo y la conversión a tu moneda es la de tu banco.</li>
        <li>Al reembolsar, el cupo se retira de tu cuenta. Si ya lo usaste para crear un calendario, ese calendario se desactiva. Si lo reembolsado es un Wrapped, su enlace privado deja de funcionar.</li>
        <li>Si te cobramos dos veces o por error, te devolvemos el cobro de más en cualquier momento.</li>
      </ul>

      <h2>Tu contenido</h2>
      <p>Lo que subes o escribes sigue siendo tuyo. Nos autorizas a almacenarlo y mostrarlo a quien tenga el código o el enlace, solo para prestar el servicio. Declaras que tienes derecho a usarlo (fotos, textos, enlaces) y que no infringe derechos de terceros.</p>

      <h2>Uso no permitido</h2>
      <ul>
        <li>Contenido ilegal, que acose, amenace, discrimine o sea sexualmente explícito, o que involucre a menores de forma inapropiada.</li>
        <li>Suplantar a otras personas, hacer spam o intentar acceder a calendarios o cuentas que no son tuyos.</li>
        <li>Intentar vulnerar, sobrecargar o automatizar abusivamente el servicio, o abusar de cupones y pagos.</li>
      </ul>
      <p>Podemos retirar contenido o suspender cuentas que incumplan estas reglas.</p>

      <h2>Enlaces y terceros</h2>
      <p>Los calendarios pueden incluir enlaces a otros sitios. No controlamos ni respondemos por su contenido.</p>

      <h2>Disponibilidad y responsabilidad</h2>
      <p>Hacemos lo posible por que Lazo funcione todo el tiempo, pero se ofrece «tal cual», sin garantía de disponibilidad continua. Guarda copia de lo que sea importante para ti. En la medida que permita la ley, no respondemos por daños indirectos ni por pérdidas derivadas del uso del servicio. Esto no afecta los derechos que la ley te da como consumidor.</p>

      <h2>Peticiones, quejas y reclamos</h2>
      <p>Escríbenos a <a href={`mailto:${SELLER.email}`}>{SELLER.email}</a> y te respondemos lo antes posible. También puedes acudir a la Superintendencia de Industria y Comercio (SIC), autoridad de protección al consumidor en Colombia.</p>

      <h2>Datos personales</h2>
      <p>Tratamos tus datos como explica la <Link href="/privacidad">Política de privacidad</Link>.</p>

      <h2>Cambios y terminación</h2>
      <p>Podemos actualizar estos términos; los cambios no afectan compras ya hechas y, si son importantes, te avisaremos. El uso continuado implica aceptarlos. Puedes dejar de usar Lazo y pedir que borremos tu cuenta cuando quieras.</p>

      <h2>Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de Colombia. Las diferencias se resolverán ante los jueces de Medellín, sin perjuicio de tu derecho a acudir a la SIC.</p>
    </LegalPage>
  );
}

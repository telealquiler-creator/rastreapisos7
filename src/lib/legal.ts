export type LegalDocumentId =
  | 'condiciones'
  | 'privacidad'
  | 'cookies'
  | 'devoluciones';

export interface LegalSection {
  heading?: string;
  body: string[];
  bullets?: string[];
}

export interface LegalDocumentContent {
  id: LegalDocumentId;
  label: string;
  title: string;
  updatedAt?: string;
  sections: LegalSection[];
}

export const COMPANY_LEGAL_INFO = {
  brand: 'RastreaPisos',
  legalName: 'LandingTrack, SL',
  cif: 'B02925584',
  address: 'Gran Vía Marqués del Túria, 49, 1ª planta, Oficina 1, 46005 Valencia',
  contactEmail: 'info@rastreapisos.com',
  privacyEmail: 'rgdp@rastreapisos.com',
  phone: '+34 691 24 01 41',
};

export const LEGAL_DOCUMENTS: Record<LegalDocumentId, LegalDocumentContent> = {
  condiciones: {
    id: 'condiciones',
    label: 'aviso legal',
    title: 'Aviso Legal — RastreaPisos.com',
    updatedAt: 'Última actualización: 22 de agosto de 2023',
    sections: [
      {
        body: [
          'De conformidad con lo establecido en la Ley 34/2002, de 11 de julio, de servicios de la sociedad de la información y de comercio electrónico, el acceso al sitio web rastreapisos.com (en adelante, el “Sitio Web”) está sujeto a la información contenida en el presente Aviso Legal.',
        ],
      },
      {
        heading: 'Datos identificativos',
        body: [
          'Usted está visitando la página web rastreapisos.com titularidad de LandingTrack, SL, con domicilio social a efecto de notificaciones en Gran Vía Marqués del Túria, 49, 1º, OFICINA 1, 46005, Valencia, con CIF B02925584, en adelante EL TITULAR.',
          'Puede contactar con EL TITULAR por correo postal en la dirección indicada, en el correo electrónico rgdp@rastreapisos.com / info@rastreapisos.com o en el teléfono +(34) 691 24 01 41.',
        ],
      },
      {
        heading: 'Usuarios',
        body: [
          'Las presentes condiciones tienen por finalidad regular el uso de la página web de EL TITULAR que pone a disposición del público. El acceso y/o uso atribuye la condición de USUARIO, que acepta desde dicho acceso y/o uso las condiciones generales de uso aquí reflejadas, independientemente de las condiciones generales de contratación que en su caso resulten de obligado cumplimiento.',
          'El acceso al presente Sitio Web está destinado exclusivamente a mayores de 18 años.',
        ],
      },
      {
        heading: 'Uso del portal',
        body: [
          'El Sitio Web proporciona acceso a informaciones, servicios, programas o datos pertenecientes a EL TITULAR o a sus licenciantes. El usuario asume la responsabilidad del uso del portal, incluida el alta necesaria para acceder a determinados servicios o contenidos de pago, aportando información veraz y lícita y haciendo un uso diligente y confidencial de sus credenciales.',
        ],
        bullets: [
          'No incurrir en actividades ilícitas, ilegales o contrarias a la buena fe y al orden público.',
          'No difundir contenidos o propaganda racista, xenófoba, pornográfico-ilegal, de apología del terrorismo o atentatoria contra los derechos humanos.',
          'No provocar daños en los sistemas físicos y lógicos de LandingTrack, SL, sus proveedores o terceros, ni introducir virus informáticos.',
          'No intentar acceder ni utilizar las cuentas de correo electrónico de otros usuarios ni manipular sus mensajes.',
          'No utilizar el sitio web ni su información con fines comerciales, políticos o publicitarios no autorizados, ni enviar correo no solicitado.',
        ],
      },
      {
        body: [
          'EL TITULAR se reserva el derecho a retirar comentarios y aportaciones que vulneren el respeto a la dignidad de la persona o resulten inadecuados, así como a cambiar, suspender o cancelar cualquier contenido o servicio ofrecido en el sitio web.',
        ],
      },
      {
        heading: 'Propiedad intelectual e industrial',
        body: [
          'EL TITULAR es propietario de todos los derechos de propiedad intelectual e industrial de su página web y de los elementos contenidos en la misma (imágenes, fotografías, audio, vídeo, software, textos, marcas, logotipos, estructura y diseño). Quedan expresamente prohibidas su reproducción, distribución y comunicación pública con fines comerciales sin autorización del TITULAR.',
        ],
      },
      {
        heading: 'Exclusión de garantías y responsabilidad',
        body: [
          'EL USUARIO reconoce que la utilización de la página web se desarrolla bajo su exclusiva responsabilidad. EL TITULAR no asume responsabilidad por la disponibilidad o continuidad del servicio, la infracción de legislación vigente por terceros, códigos maliciosos, accesos fraudulentos de terceros no autorizados, exactitud o actualidad de los contenidos publicados por terceros, fallos en redes de telecomunicaciones o causas de fuerza mayor.',
        ],
      },
      {
        heading: 'Modificaciones, enlaces y exclusión',
        body: [
          'EL TITULAR se reserva el derecho de modificar sin previo aviso los contenidos, servicios y condiciones del portal. Los cambios significativos se comunicarán mediante aviso destacado o correo electrónico. Los enlaces a terceros se rigen por las políticas de privacidad de dichos sitios, sin responsabilidad del TITULAR.',
          'EL TITULAR se reserva el derecho a denegar o retirar el acceso al portal y/o servicios sin advertencia previa a los usuarios que incumplan este Aviso Legal.',
        ],
      },
      {
        heading: 'Legislación aplicable y jurisdicción',
        body: [
          'Los términos y condiciones que rigen esta página web se encuentran salvaguardados por la legislación española. Cualquier controversia se somete a la exclusiva jurisdicción de los tribunales de la ciudad de Valencia.',
        ],
      },
      {
        heading: 'Menores de edad',
        body: [
          'El Sitio Web dirige sus servicios exclusivamente a mayores de 18 años. Los menores no están autorizados a utilizar nuestros servicios ni enviar datos personales; los padres o tutores legales son responsables de supervisar su acceso.',
        ],
      },
      {
        heading: 'Medidas de seguridad — SSL',
        body: [
          'El Sitio Web cuenta con certificado SSL/TLS (HTTPS) para proteger la información transmitida entre el navegador del usuario y los servidores, además de medidas de control de acceso, encriptación, protección frente a malware y ataques cibernéticos, copias de seguridad periódicas, formación del personal y revisión continua de seguridad. En caso de brecha de seguridad, EL TITULAR lo comunicará a los usuarios afectados y a las autoridades competentes.',
        ],
      },
    ],
  },
  privacidad: {
    id: 'privacidad',
    label: 'política de privacidad',
    title: 'Política de privacidad',
    sections: [
      {
        heading: 'Responsable del tratamiento',
        body: [
          'LandingTrack, SL (CIF B02925584), con domicilio en Gran Vía Marqués del Túria, 49, 1ª planta, Oficina 1, 46005 Valencia. Correo de privacidad: rgdp@rastreapisos.com · Contacto: info@rastreapisos.com · Tel.: +(34) 691 24 01 41.',
        ],
      },
      {
        heading: 'Datos tratados y finalidad',
        body: [
          'Tus listas personales (Favoritos, Contactados, Descartados, No disponibles y Alquilados), notas, preferencias de filtros y perfil se almacenan de forma aislada solo para tu usuario.',
          'Al registrarte en modo Freemium solicitamos nombre y apellidos, correo electrónico y teléfono. Al abonar un servicio o factura se solicitan además DNI / NIF / número de pasaporte y dirección a efectos de notificaciones para emitir la factura correspondiente y cumplir obligaciones legales.',
          'Si conectas Google Drive, RastreaPisos únicamente accede a los archivos de copia de seguridad creados por la propia aplicación.',
        ],
      },
      {
        heading: 'Derechos',
        body: [
          'Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a rgdp@rastreapisos.com.',
        ],
      },
    ],
  },
  cookies: {
    id: 'cookies',
    label: 'política de cookies',
    title: 'Política de Cookies',
    sections: [
      {
        body: [
          'Usamos cookies para ayudarle a navegar de manera eficiente y realizar ciertas funciones. Las cookies categorizadas como “Necesarias” se guardan en su navegador, ya que son esenciales para permitir las funcionalidades básicas del sitio web.',
          'También utilizamos cookies de terceros que nos ayudan a analizar cómo utiliza este sitio web, guardar sus preferencias y aportar contenido y publicidad relevantes. Estas cookies solo se guardan en su navegador previo consentimiento por su parte. Puede activar o desactivar algunas o todas estas cookies, aunque su desactivación podría afectar a su experiencia de navegación.',
        ],
      },
      {
        heading: 'Cookies necesarias (siempre activas)',
        body: [
          'Cruciales para las funciones básicas del sitio web; el sitio no funcionará de la forma prevista sin ellas. No almacenan datos de identificación personal.',
        ],
      },
      {
        heading: 'Cookies funcionales',
        body: [
          'Ayudan a realizar funcionalidades como compartir contenido en redes sociales, recopilar comentarios y otras características de terceros.',
        ],
      },
      {
        heading: 'Cookies analíticas',
        body: [
          'Permiten comprender cómo interactúan los visitantes con el sitio web (número de visitantes, porcentaje de rebote, fuente de tráfico, etc.).',
        ],
        bullets: [
          '_ga (Duración: 1 año) — Google Analytics. Calcula datos de visitante, sesión y campaña y realiza seguimiento del uso del sitio de forma anónima.',
        ],
      },
      {
        heading: 'Cookies de rendimiento',
        body: [
          'Se utilizan para comprender y analizar los índices de rendimiento clave del sitio web. Actualmente no hay cookies adicionales para mostrar en esta categoría.',
        ],
      },
      {
        heading: 'Cookies publicitarias / anuncios',
        body: [
          'Se utilizan para ofrecer anuncios personalizados basados en visitas anteriores y analizar la efectividad de las campañas.',
        ],
        bullets: [
          'YSC (Duración: sesión) — YouTube. Registra las visualizaciones de vídeos incrustados de YouTube.',
        ],
      },
      {
        heading: 'Otras cookies no categorizadas',
        body: [
          'Cookies en proceso de análisis que aún no se han clasificado en una categoría concreta:',
        ],
        bullets: [
          'alerta (Duración: caducada) — Descripción no disponible actualmente.',
          'm (Duración: 1 año, 1 mes y 4 días) — Descripción no disponible actualmente.',
        ],
      },
      {
        heading: 'Contacto',
        body: [
          'Gran Vía Marqués del Túria, 49, 1ª planta, Oficina 1, 46005 Valencia · info@rastreapisos.com · +(34) 691 24 01 41.',
        ],
      },
    ],
  },
  devoluciones: {
    id: 'devoluciones',
    label: 'política de devoluciones',
    title: 'Política de devoluciones y reembolsos',
    sections: [
      {
        body: [
          '¡Gracias por comprar en RastreaPisos (LandingTrack, SL)!',
          'Ofrecemos reembolso y/o cambio dentro de los primeros 30 días de tu compra. Si han transcurrido 30 días desde tu compra, no se te ofrecerá un reembolso y/o cambio de ningún tipo.',
        ],
      },
      {
        heading: 'Elegibilidad para reembolsos y cambios',
        body: [],
        bullets: [
          'El servicio o artículo debe encontrarse sin usar y en las mismas condiciones en que fue recibido.',
          'En caso de bienes físicos, el artículo debe estar en el embalaje original.',
          'Para completar tu devolución, requerimos un recibo o comprobante de compra.',
          'Solo se pueden reembolsar las compras de precio regular; las compras en promoción o descuento no se pueden reembolsar.',
          'Si el artículo fue marcado como regalo y se envió directamente a ti, recibirás un crédito de regalo por el valor de tu devolución.',
        ],
      },
      {
        heading: 'Cambios (si es aplicable)',
        body: [
          'Solo reemplazamos los artículos o servicios si presentan un defecto o daño. Si necesitas cambiarlo por el mismo artículo, envíanos un correo a info@rastreapisos.com y, cuando proceda, remítelo a Gran Vía Marqués del Túria, 49, 1ª planta, Oficina 1, 46005 Valencia.',
        ],
      },
      {
        heading: 'Bienes exentos y reembolsos parciales',
        body: [
          'Están exentos de reembolso las tarjetas de regalo (gift cards) y algunos artículos de salud y cuidado personal.',
          'En su caso, solo se concederán reembolsos parciales para artículos que no estén en su estado original, estén dañados o presenten faltas por razones ajenas a nuestro error, o que se devuelvan más de 30 días después de la entrega.',
          'Una vez recibida y revisada tu solicitud o devolución, te enviaremos un correo electrónico para notificarte su aprobación o rechazo. Si es aprobada, el reembolso se procesará automáticamente en tu tarjeta o método de pago original en el plazo habitual de tu entidad.',
        ],
      },
      {
        heading: 'Reembolsos atrasados o faltantes',
        body: [
          'Si aún no has recibido un reembolso, verifica primero tu cuenta bancaria y contacta con la entidad emisora de tu tarjeta, ya que puede tardar unos días en reflejarse oficialmente.',
          'Si tras comprobarlo sigues sin recibirlo, escríbenos a info@rastreapisos.com o llámanos al +(34) 691 24 01 41.',
        ],
      },
      {
        heading: 'Envío de devoluciones',
        body: [
          'No devuelvas el producto al fabricante; en caso de devolución física debe enviarse a Gran Vía Marqués del Túria, 49, 1ª planta, Oficina 1, 46005 Valencia.',
          'El usuario asume los gastos de envío de la devolución, que no son reembolsables. Si recibes un reembolso, el coste de envío de devolución se deducirá del importe.',
        ],
      },
      {
        heading: 'Contacto',
        body: [
          'Gran Vía Marqués del Túria, 49, 1ª planta, Oficina 1, 46005 Valencia · info@rastreapisos.com · +(34) 691 24 01 41.',
        ],
      },
    ],
  },
};

export const LEGAL_DOCUMENT_ORDER: LegalDocumentId[] = [
  'condiciones',
  'privacidad',
  'cookies',
  'devoluciones',
];

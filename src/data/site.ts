export interface NavLink {
  label: string;
  href: string;
}

export interface SocialLink {
  label: string;
  href: string;
  icon: 'instagram' | 'linkedin' | 'whatsapp' | 'tiktok';
  configured: boolean;
}

export interface ProcessStep {
  number: string;
  title: string;
  description: string;
}

export const SITE_CONFIG = {
  brandName: 'MISTYPE STUDIO',
  wordmark: 'mistype',
  wordmarkUpper: 'MISTYPE',
  location: 'San Juan, Argentina',
  year: '2025',
  siteUrl: 'https://mistype.studio',
  defaultTitle: 'MISTYPE STUDIO | Desarrollo Web y Experiencias Digitales',
  defaultDescription:
    'Estudio creativo y de ingeniería en San Juan, Argentina. Landing pages, Tienda Nube, tiendas online y software a medida.',
  whatsappHref: 'https://wa.me/',
  whatsappConfigured: false,
} as const;

export const NAV_LINKS: readonly NavLink[] = [
  { label: 'Home', href: '/#hero' },
  { label: 'Servicios', href: '/#servicios' },
  { label: 'Proceso', href: '/#proceso' },
  { label: 'FAQ', href: '/#faq' },
];

export const SOCIAL_LINKS: readonly SocialLink[] = [
  { label: 'Instagram', href: '/#footer', icon: 'instagram', configured: false },
  { label: 'LinkedIn', href: '/#footer', icon: 'linkedin', configured: false },
  { label: 'WhatsApp', href: '/#footer', icon: 'whatsapp', configured: false },
  { label: 'TikTok', href: '/#footer', icon: 'tiktok', configured: false },
];

export const PROCESS_STEPS: readonly ProcessStep[] = [
  {
    number: '01',
    title: 'DISCOVERY',
    description:
      'Transformamos conceptos en experiencias digitales mediante estrategia, diseño y desarrollo, acompañando cada proyecto desde la primera conversación hasta su lanzamiento final.',
  },
  {
    number: '02',
    title: 'STRATEGY',
    description:
      'Definimos la arquitectura, el mensaje y el recorrido ideal de tus usuarios para que cada pantalla tenga un propósito claro y orientado a resultados.',
  },
  {
    number: '03',
    title: 'DESIGN & DEV',
    description:
      'Diseñamos interfaces con identidad propia y las construimos con código limpio, animaciones fluidas y rendimiento optimizado en cada dispositivo.',
  },
  {
    number: '04',
    title: 'LAUNCH',
    description:
      'Validamos cada detalle técnico, optimizamos el posicionamiento y desplegamos tu proyecto listo para crecer, medir conversiones y escalar.',
  },
];

// Fonte única de dados e textos do site.
// Itens com `provisional: true` / TODO-CONTEUDO precisam ser confirmados antes do domínio oficial.

const mixkit = (id: number) => ({
  src: `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`,
  poster: `https://assets.mixkit.co/videos/${id}/${id}-thumb-720-0.jpg`,
  // TODO-CONTEUDO: vídeo de banco (licença gratuita parece ser só uso pessoal). Trocar por vídeo real ou licenciado.
  provisional: true as const,
});

export type Stat = { value: number; prefix?: string; suffix?: string; label: string; provisional: true };
export type Testimonial = { name: string; role: string; company?: string; quote?: string; provisional?: boolean };

export const SITE = {
  name: 'Planos Academy',
  legalName: 'Instituto Planos',
  cnpj: '52.100.659/0001-13',
  year: 2026,
  whatsapp: '5571999633980',
  whatsappDisplay: '(71) 99963-3980',
  alunoUrl: 'https://cursos.planos.academy/',
  checkoutUrl: 'https://pay.herospark.com/jornada-do-lider-63707',
  social: {
    instagram: 'https://www.instagram.com/planosinstituto/',
    youtube: 'https://www.youtube.com/c/InstitutoPlanos',
    linkedin: 'https://www.linkedin.com/in/instituto-planos-aa2ba996/',
  },
  waMessages: {
    academia: 'Olá! Gostaria de solicitar uma proposta da Planos Academy para a minha empresa.',
    jornada: 'Olá! Tenho interesse na Jornada do Líder.',
    geral: 'Olá! Vim pelo site da Planos Academy.',
    assistente: 'Olá! Vim pelo assistente do site da Planos Academy e gostaria de falar com um consultor.',
  },
  // TODO-CONTEUDO: números a confirmar (o site antigo se contradiz).
  stats: [
    { value: 20000, prefix: '+', label: 'participantes treinados em seminários e programas', provisional: true },
    { value: 600, prefix: '+', label: 'seminários e programas realizados', provisional: true },
    { value: 100, prefix: '+', label: 'organizações atendidas no Brasil e no exterior', provisional: true },
    { value: 100, suffix: '%', label: 'dos clientes nos indicariam', provisional: true },
  ] satisfies Stat[],
  clients: [
    'Hospital Aristides Maltez',
    'CCR',
    'ERB Brasil',
    'MDC Energia',
    'Laboratório Multimagem',
    'N&A Consultants',
  ],
  // Só o depoimento de Washington Couto tem texto conhecido (paráfrase do site antigo) — TODO-CONTEUDO: texto literal.
  testimonials: [
    {
      name: 'Washington Couto',
      role: 'Diretor Administrativo',
      company: 'Hospital Aristides Maltez',
      quote: 'Um ambiente descontraído, com disciplina e um olhar de coletividade que transformou a nossa liderança.',
      provisional: true,
    },
    { name: 'Gerdriano Nogueira', role: 'Gerente', company: 'ERB Brasil' },
    { name: 'Jaime Oliveira', role: 'Líder', company: 'CCR' },
    { name: 'Ingredy Brandão', role: 'Gerente de Unidade', company: 'Laboratório Multimagem' },
    { name: 'Leonardo Bacelar', role: 'Head de Gente e Gestão', company: 'MDC Energia' },
    { name: 'Diogo Mesquita', role: 'Empresário e médico' },
    { name: 'Rose Scofield', role: 'Gerente administrativa e controladoria', company: 'N&A Consultants & Associates' },
  ] satisfies Testimonial[],
  // v2: o widget do assistente aparece só no visual, sem chamar o agente.
  chatDemo: true,
  chatDemoAnswer: 'Obrigado pela mensagem! O assistente da Planos Academy está chegando e logo vai responder por aqui.',
  jornada: {
    hours: '≈ 20 horas',
    guaranteeDays: 7,
  },
  videos: {
    hero: mixkit(13218),
    sol1: mixkit(42666),
    sol2: mixkit(48712),
    sol3: mixkit(46750),
    jornada: mixkit(316),
  },
} as const;

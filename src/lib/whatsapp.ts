import { SITE } from '../data/site';

export function whatsappUrl(text: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}

export type Lead = { nome?: string; empresa?: string; lideres?: string };

export function buildLeadMessage(lead: Lead): string {
  const nome = lead.nome?.trim() ?? '';
  const empresa = lead.empresa?.trim() ?? '';
  const lideres = lead.lideres?.trim() ?? '';
  if (!nome && !empresa && !lideres) return SITE.waMessages.academia;

  const parts = ['Olá!'];
  if (nome && empresa) parts.push(`Sou ${nome}, da ${empresa}.`);
  else if (nome) parts.push(`Sou ${nome}.`);
  else if (empresa) parts.push(`Sou da ${empresa}.`);
  parts.push(
    lideres
      ? `Temos cerca de ${lideres} líderes e gostaria de saber sobre a Planos Academy.`
      : 'Gostaria de saber sobre a Planos Academy.',
  );
  return parts.join(' ');
}

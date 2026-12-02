import { getAuthFileIcon } from '@/features/authFiles/constants';
import { PROVIDER_LOGOS } from '@/features/providers/brandLogos';
import type { ProviderBrand } from '@/features/providers/types';
import type { ResolvedTheme } from '@/types';
import type { RoutingMember } from '@/types/routing';

const FAMILY_BRANDS: Record<string, ProviderBrand> = {
  gemini: 'gemini',
  interactions: 'interactions',
  codex: 'codex',
  meta: 'meta',
  xai: 'xai',
  claude: 'claude',
  vertex: 'vertex',
  'openai-compatibility': 'openaiCompatibility',
};

export function memberIcon(member: RoutingMember, theme: ResolvedTheme): string | null {
  if (member.kind === 'credential') return getAuthFileIcon(member.family, theme);
  const logo = PROVIDER_LOGOS[FAMILY_BRANDS[member.family]];
  if (!logo) return null;
  return theme === 'dark' && logo.darkSrc ? logo.darkSrc : logo.src;
}

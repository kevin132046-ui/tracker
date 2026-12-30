import type { IntroStyle } from '@/lib/wafu/intro';
import type { WafuTheme } from '@/lib/wafu/theme';
import { petal } from '@/components/wafu/Emblem';

/** A small picture of each opening, for the 開場款式 choice in the settings. */
export default function IntroThumb({ theme, style }: { theme: WafuTheme; style: IntroStyle }) {
  return <svg className="intro-thumb" viewBox="0 0 72 46" aria-hidden="true" focusable="false">
    {theme === 'kikyo' && style === 'ink' && <>
      <path fill="#ebe2cf" d="M0 0h72v46H0Z" />
      <path fill="#1f1914" d="M12 9c3-6 9-3 13-6 5-3 10 1 14 2 5 0 7 5 9 9 2 4-1 8-1 12 1 5-5 6-8 9-4 4-9 0-13 2-5 2-8-2-12-3-5-1-5-6-6-10-1-5 2-9 4-15Z" />
      <g transform="translate(13.500 3.500) scale(.52)" fill="#8d83dc" stroke="#efe6d2" strokeWidth="1.500">{[0, 72, 144, 216, 288].map((a) => <path key={a} d={petal(a)} />)}</g>
      <circle fill="#efe6d2" cx="30.100" cy="20.900" r="1.500" />
      <g fill="#1f1914"><circle cx="49" cy="41" r="1.800" /><circle cx="54.500" cy="36" r="1.800" /><circle cx="58" cy="30.500" r="1.800" /></g>
      <path stroke="#2b241c" strokeWidth="1.800" d="M62 6v12" /><path fill="#b5382c" d="M59 21.500h6v6h-6Z" />
    </>}
    {theme === 'shigure' && style === 'ink' && <>
      <path fill="#0b181d" d="M0 0h72v46H0Z" />
      <path fill="#6ba9b8" d="M0 30c10-4 14-7 24-10s14-5 24-9 14-6 24-9v17c-9 3-13 6-23 9s-15 6-25 8-14 5-24 5Z" />
      <path fill="#d5eaef" d="M0 37c14-6 24-6 38-12s22-8 34-13v7c-9 3-13 6-23 9s-15 6-25 8-14 5-24 5Z" />
      <path fill="#174050" d="M15 33l4-9 4 7.500ZM31 27l3.500-8 3.500 6Z" /><path fill="#ffc861" d="M44 22.500h2.500V25H44Z" />
      <circle fill="none" stroke="#dcebea" strokeWidth="2" cx="58" cy="11" r="6.500" />
      <path stroke="#dcebea" strokeWidth="1.800" d="M9 6v12" />
    </>}
    {theme === 'kikyo' && style === 'scene' && <>
      <path fill="#151e46" d="M0 0h72v46H0Z" />
      <path stroke="#9dbcf0" strokeOpacity=".22" strokeWidth=".7" d="M6 0v46M18 0v46M30 0v46M42 0v46M54 0v46M66 0v46M0 5h72M0 17h72M0 29h72M0 41h72" />
      <path fill="none" stroke="#b9cdfa" strokeWidth="1" strokeLinejoin="round" d="M36 4 46.500 39 18 17H54L25.500 39Z" />
      <g transform="translate(17.300 3.900) scale(.584)" fill="#9184ee" stroke="#ddd5ff" strokeWidth="1.600">{[0, 72, 144, 216, 288].map((a) => <path key={a} d={petal(a)} />)}</g>
      <ellipse fill="#eef2ff" cx="36" cy="23.500" rx="6.500" ry="4" /><circle fill="#4a5cc6" cx="36" cy="23.500" r="3" /><path stroke="#fff" strokeWidth="1" d="M36 21v5" />
      <g fill="#4a66c4"><circle cx="36" cy="4.500" r="2.600" /><circle cx="18" cy="17" r="2.600" /><circle cx="25.500" cy="39" r="2.600" /></g><g fill="#f5f0e2"><circle cx="54" cy="17" r="2.600" /><circle cx="46.500" cy="39" r="2.600" /></g>
    </>}
    {theme === 'shigure' && style === 'scene' && <>
      <path fill="#10304a" d="M0 0h72v46H0Z" />
      <circle fill="#eef3fc" cx="55" cy="11" r="5.500" /><circle fill="none" stroke="#b3bffa" strokeWidth="1.300" strokeDasharray="3 1.800" cx="55" cy="11" r="8.600" />
      <path fill="#1d4a5f" d="M0 22c10-6 18-8 28-3s20 4 44 2v10H0Z" /><path fill="#e8f2f6" d="M0 26c14-3 26 0 38-2s22 1 34-1v6H0Z" />
      <path fill="#0c2432" d="M7 17h14v8H7Z" /><path fill="#e3eff4" d="M5 18l4-4h10l4 4Z" /><path fill="#f6c65c" d="M9.500 19.500h2v2h-2ZM13 19.500h2v2h-2ZM16.500 19.500h2v2h-2Z" />
      <path fill="#7fd0e6" stroke="#1c3b52" strokeWidth="1.200" d="M31 20h9l1.500 13h-12Z" /><path fill="#fff" stroke="#1c3b52" strokeWidth="1.200" d="M31.500 16h8v4h-8Z" />
      <path fill="#3fa5bb" d="M0 31c12-2.500 20 2 34 0s24-1 38 0v15H0Z" /><path fill="none" stroke="#dff7fa" strokeWidth="1" d="M0 31c12-2.500 20 2 34 0s24-1 38 0" />
      <circle fill="#f6c65c" cx="17" cy="38" r="2.300" /><circle fill="#f6c65c" cx="58" cy="39" r="2.600" />
    </>}
  </svg>;
}

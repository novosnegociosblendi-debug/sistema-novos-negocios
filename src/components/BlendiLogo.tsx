import { useState, type ImgHTMLAttributes } from 'react'

export interface BlendiLogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  variant?: 'full' | 'symbol'
  theme?: 'light' | 'dark'
  className?: string
  alt?: string
}

/**
 * Logo oficial da Blendi Empreendimentos.
 * - Formas verde-limão + verde médio com texto escuro "BLENDI EMPREENDIMENTOS".
 * - Suporta fallback gracioso com SVG vetorial de alta definição da marca.
 */
export function BlendiLogo({
  variant = 'full',
  theme = 'light',
  className = 'h-9 w-auto object-contain',
  alt = 'Blendi Empreendimentos',
  ...props
}: BlendiLogoProps) {
  const [useFallback, setUseFallback] = useState(false)

  // Imagem JPEG oficial salva no projeto
  const primarySrc = '/blendi-logo.jpeg'
  const fallbackSvg = '/blendi-logo.svg'

  if (useFallback) {
    return (
      <img
        src={fallbackSvg}
        alt={alt}
        className={className}
        loading="eager"
        decoding="async"
        {...props}
      />
    )
  }

  return (
    <img
      src={primarySrc}
      alt={alt}
      className={className}
      loading="eager"
      decoding="async"
      onError={() => setUseFallback(true)}
      {...props}
    />
  )
}

/**
 * Ícone / Símbolo da folha dupla Blendi para uso compacto (ex.: favicon, avatares, badges).
 */
export function BlendiSymbol({ className = 'size-8', ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 80 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Folha superior verde-limão */}
      <path d="M 5 0 C 45 0, 75 25, 75 65 C 75 105, 45 130, 5 130 Z" fill="#A2CD1C" />
      {/* Folha inferior verde médio */}
      <path d="M 5 35 C 45 35, 75 60, 75 100 C 75 140, 45 165, 5 165 Z" fill="#41B328" />
      {/* Interseção */}
      <path d="M 5 35 C 45 35, 75 60, 75 65 C 75 105, 45 130, 5 130 Z" fill="#78A81E" />
    </svg>
  )
}

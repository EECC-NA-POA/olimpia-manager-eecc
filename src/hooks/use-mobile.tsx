import * as React from "react"

/** Já vale no primeiro desenho, sem piscar a outra versão */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = React.useState(() => window.matchMedia(query).matches)

  React.useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    onChange()
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [query])

  return matches
}

/** Largura de celular (abaixo do `md:` do Tailwind) */
export const useIsMobile = () => useMediaQuery("(max-width: 767px)")

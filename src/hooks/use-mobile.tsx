import * as React from "react"

const QUERY = "(max-width: 767px)"

/** Largura de celular (abaixo do `md:` do Tailwind). Já vale no primeiro desenho, sem piscar a versão do computador. */
export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(() => window.matchMedia(QUERY).matches)

  React.useEffect(() => {
    const mql = window.matchMedia(QUERY)
    const onChange = () => setIsMobile(mql.matches)
    onChange()
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return isMobile
}

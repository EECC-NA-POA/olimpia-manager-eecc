import * as React from "react"

import { Input } from "@/components/ui/input"

interface MaskedInputProps extends Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> {
  value: string
  onValueChange: (value: string) => void
  /** Recebe o texto digitado e devolve o texto formatado */
  mask: (value: string) => string
}

const countDigits = (text: string) => text.replace(/\D/g, "").length

/** Campo de números com formatação automática. O cursor fica no lugar ao corrigir no meio do texto. */
const MaskedInput = React.forwardRef<HTMLInputElement, MaskedInputProps>(
  ({ value, onValueChange, mask, ...props }, forwardedRef) => {
    const inputRef = React.useRef<HTMLInputElement | null>(null)
    const digitsBeforeCaretRef = React.useRef<number | null>(null)
    React.useImperativeHandle(forwardedRef, () => inputRef.current!)

    const text = mask(value)

    React.useLayoutEffect(() => {
      const input = inputRef.current
      const wanted = digitsBeforeCaretRef.current
      digitsBeforeCaretRef.current = null
      if (!input || wanted === null || document.activeElement !== input) return

      let position = 0
      while (position < text.length && countDigits(text.slice(0, position)) < wanted) position++
      input.setSelectionRange(position, position)
    })

    return (
      <Input
        {...props}
        ref={inputRef}
        value={text}
        inputMode={props.inputMode ?? "numeric"}
        onChange={event => {
          const caret = event.target.selectionStart ?? event.target.value.length
          digitsBeforeCaretRef.current = countDigits(event.target.value.slice(0, caret))
          onValueChange(mask(event.target.value))
        }}
      />
    )
  }
)
MaskedInput.displayName = "MaskedInput"

export { MaskedInput }

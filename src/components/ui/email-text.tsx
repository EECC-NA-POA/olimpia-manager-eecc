/** E-mail ou chave PIX: sem espaço para a linha toda, quebra depois do @, e não no meio da palavra. */
export const EmailText = ({ text }: { text: string }) => {
  const [mailbox, ...domain] = text.split("@")
  return (
    <span className="[overflow-wrap:anywhere]">
      {mailbox}{domain.length > 0 && <>@<wbr />{domain.join("@")}</>}
    </span>
  )
}

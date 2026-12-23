/**
 * iPhone parado antes do iOS 15.4 não tem estes dois comandos, usados no nosso código e na leitura de textos formatados.
 * Sem eles a tela inteira para de funcionar, inclusive a página do evento que chega pelo WhatsApp.
 * Precisa ser o primeiro import de `main.tsx`.
 */
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, 'at', {
    value(this: unknown[], index: number) {
      return this[index < 0 ? this.length + index : index];
    },
    configurable: true,
    writable: true,
  });
}

if (!('hasOwn' in Object)) {
  Object.defineProperty(Object, 'hasOwn', {
    value: (target: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(target, key),
    configurable: true,
    writable: true,
  });
}

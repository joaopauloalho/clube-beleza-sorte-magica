import { randomInt } from 'node:crypto'

/** Potência de 2, para a divisão ser exata, e dentro do limite do randomInt, que é 2 ** 48. */
const PASSOS = 2 ** 47

/**
 * O acaso do sorteio: um número de 0 (incluído) a 1 (fora), do gerador criptográfico do Node.
 * A sequência do Math.random pode ser prevista por quem vê os resultados anteriores.
 */
export function acasoSeguro(): number {
  return randomInt(PASSOS) / PASSOS
}

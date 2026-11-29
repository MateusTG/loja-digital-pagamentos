/**
 * Dinheiro é guardado em centavos (inteiro) para fugir dos erros de ponto flutuante.
 * O gateway trabalha em reais, então a conversão acontece só na borda (no adaptador).
 */
export function centsToReais(cents: number): number {
    return cents / 100;
}

export function reaisToCents(reais: number): number {
    // Math.round corrige casos como 0.1 * 3 * 100 = 30.000000000000004
    return Math.round(reais * 100);
}

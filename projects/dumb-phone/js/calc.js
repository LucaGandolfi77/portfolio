/** calc.js — small integer calculator (pure). */

export const OPERATORS = ['+', '-', '*', '/'];

export function nextOperator(operator) {
  const index = OPERATORS.indexOf(operator);
  return OPERATORS[(index + 1) % OPERATORS.length];
}

export function calculate(expression) {
  const tokens = String(expression || '').match(/\d+|[+\-*/]/g);
  if (!tokens || tokens.length < 3 || tokens.length % 2 === 0) return 'Error';
  let result = Number(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) {
    const operator = tokens[i];
    const value = Number(tokens[i + 1]);
    if (!Number.isFinite(value)) return 'Error';
    if (operator === '+') result += value;
    else if (operator === '-') result -= value;
    else if (operator === '*') result *= value;
    else if (operator === '/') {
      if (value === 0) return 'Error';
      result /= value;
    }
  }
  if (!Number.isFinite(result)) return 'Error';
  return String(Math.round(result * 1e6) / 1e6);
}

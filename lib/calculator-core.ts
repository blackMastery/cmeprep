/**
 * The on-screen calculator's arithmetic. It works left to right, like the
 * basic calculator in the real exam: 2 + 3 × 4 is 20.
 */

export type Operator = "+" | "-" | "*" | "/";
export type CalculatorKey =
  | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"
  | "." | "=" | "clear" | "back" | Operator;

export type CalculatorState = {
  /** The number being typed; null when the display shows `value`. */
  entry: string | null;
  /** The running result, unrounded so that 1 ÷ 3 × 3 is 1. */
  value: number;
  operator: Operator | null;
  error: string | null;
};

const MAX_DIGITS = 10;

export const CALCULATOR_START: CalculatorState = {
  entry: null,
  value: 0,
  operator: null,
  error: null,
};

/** 10 significant digits hides binary rounding: 0.1 + 0.2 shows 0.3. */
export const formatNumber = (n: number) => String(Number(n.toPrecision(MAX_DIGITS)));

export function calculatorDisplay(state: CalculatorState): string {
  return state.error ?? state.entry ?? formatNumber(state.value);
}

const OPERATIONS: Record<Operator, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
};

export function pressKey(state: CalculatorState, key: CalculatorKey): CalculatorState {
  if (key === "clear") return CALCULATOR_START;
  if (state.error) {
    // A number starts over; carrying on from an error would mean nothing.
    return /^[\d.]$/.test(key) ? pressKey(CALCULATOR_START, key) : state;
  }

  if (key === "back") {
    // Only what is being typed can be corrected, not a result.
    return state.entry === null
      ? state
      : { ...state, entry: state.entry.slice(0, -1) || "0" };
  }

  if (key === ".") {
    const entry = state.entry ?? "0";
    return entry.includes(".") ? state : { ...state, entry: `${entry}.` };
  }

  if (/^\d$/.test(key)) {
    const entry = state.entry ?? "";
    if (entry.replace(".", "").length >= MAX_DIGITS) return state;
    return { ...state, entry: entry === "0" ? key : entry + key };
  }

  // An operator or equals: settle the pending sum first. With no second
  // number typed there is nothing to settle, so "5 × +" just swaps to +.
  let { value } = state;
  if (state.entry !== null) {
    const typed = Number(state.entry);
    if (state.operator === "/" && typed === 0) {
      return { ...CALCULATOR_START, error: "Can't divide by 0" };
    }
    value = state.operator ? OPERATIONS[state.operator](value, typed) : typed;
  }
  if (!Number.isFinite(value)) return { ...CALCULATOR_START, error: "Too large" };
  return { entry: null, value, operator: key === "=" ? null : (key as Operator), error: null };
}

/** Keyboard keys the calculator takes. C is left out: it picks option C. */
const KEYBOARD: Record<string, CalculatorKey> = {
  Backspace: "back",
  Delete: "clear",
  Enter: "=",
  "=": "=",
  "+": "+",
  "-": "-",
  "*": "*",
  x: "*",
  "/": "/",
  ".": ".",
};

export function keyFromKeyboard(key: string): CalculatorKey | null {
  if (/^\d$/.test(key)) return key as CalculatorKey;
  return Object.hasOwn(KEYBOARD, key) ? KEYBOARD[key] : null;
}

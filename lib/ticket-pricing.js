function readPrice(envKey, fallback) {
  const value = Number(process.env[envKey]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export const TICKET_PRICES = {
  student: readPrice("TICKET_PRICE_STUDENT", 1),
  "non-student": readPrice("TICKET_PRICE_NON_STUDENT", 2),
};

export const TICKET_TYPES = {
  student: {
    id: "student",
    label: "Student",
    description: "Valid campus student ID required at entry",
    get price() {
      return TICKET_PRICES.student;
    },
  },
  "non-student": {
    id: "non-student",
    label: "Non-student",
    description: "General admission",
    get price() {
      return TICKET_PRICES["non-student"];
    },
  },
};

export function getTicketPrice(ticketType, isWalkIn) {
  if (isWalkIn) {
    return 0;
  }
  return TICKET_PRICES[ticketType] ?? 0;
}

export function requiresPayment(price) {
  return price > 0;
}

export function formatPriceINR(amount) {
  if (amount === 0) {
    return "Free";
  }
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function toPaise(amountInr) {
  return Math.round(amountInr * 100);
}

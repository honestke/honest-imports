/**
 * How an item reaches the customer, and who takes the customer's money.
 * Recorded on every order line so retailer money, pass-through costs and
 * HONEST IMPORTS revenue can be kept apart in the ledger.
 *
 * Only "assisted" is available today. The others are listed so the records
 * have room for them; each needs a retailer's approval and a live test with
 * a real authorised integration before it can be switched on.
 */
export type FulfilmentModel = "assisted" | "affiliate" | "direct_api";

export const FULFILMENT_MODELS: Record<FulfilmentModel, { label: string; available: boolean; howMoneyFlows: string; needs: string }> = {
  assisted: {
    label: "Assisted purchase",
    available: true,
    howMoneyFlows: "Customer pays HONEST IMPORTS; staff buy from the retailer and ship it. Item price is owed to the retailer; freight and taxes pass through; fees are revenue.",
    needs: "Nothing more. This is how every order works today.",
  },
  affiliate: {
    label: "Affiliate checkout",
    available: false,
    howMoneyFlows: "Customer pays the retailer on the retailer's own checkout; HONEST IMPORTS earns a commission later.",
    needs: "Affiliate programme approval (eBay Partner Network, Amazon Associates, an affiliate network), and only where the retailer delivers to the customer's address.",
  },
  direct_api: {
    label: "Direct order through the retailer's API",
    available: false,
    howMoneyFlows: "HONEST IMPORTS places the order through the retailer's ordering API and the retailer is paid through it.",
    needs: "eBay Order API (Limited Release) or Best Buy Commerce API (invitation only), then a live test with the real integration.",
  },
};

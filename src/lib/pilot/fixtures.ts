import type { PilotMenuItem, PilotOrder, PilotShop, PilotStorefront, PickupWindow } from "./contract";

const iceCreamWindow: PickupWindow = {
  location: "Ice cream counter",
  timezone: "America/New_York",
  cutoffAt: "2030-06-01T10:00:00-04:00",
  startsAt: "2030-06-01T12:00:00-04:00",
  endsAt: "2030-06-01T14:00:00-04:00",
};

const iceCream = {
  id: "10000000-0000-4000-8000-000000000001",
  slug: "pilot-staging-ice-cream",
  name: "Pilot Staging Ice Cream",
  pickupWindow: iceCreamWindow,
  responseMinutes: 30,
  published: true,
  paused: false,
} satisfies PilotShop;

const cookies = {
  ...iceCream,
  id: "10000000-0000-4000-8000-000000000002",
  slug: "pilot-staging-cookies",
  name: "Pilot Staging Cookies",
  pickupWindow: { ...iceCreamWindow, location: "Cookie counter" },
} satisfies PilotShop;

const fixtures = [
  {
    profileId: "20000000-0000-4000-8000-000000000001",
    orderId: "40000000-0000-4000-8000-000000000001",
    reference: "TEST-ICECREAM",
    shop: iceCream,
    menu: [
      { id: "30000000-0000-4000-8000-000000000001", shopId: iceCream.id, name: "Vanilla pint", description: "", priceCents: 800, available: true },
      { id: "30000000-0000-4000-8000-000000000003", shopId: iceCream.id, name: "Strawberry pint", description: "", priceCents: 900, available: false },
    ],
  },
  {
    profileId: "20000000-0000-4000-8000-000000000002",
    orderId: "40000000-0000-4000-8000-000000000002",
    reference: "TEST-COOKIES",
    shop: cookies,
    menu: [
      { id: "30000000-0000-4000-8000-000000000002", shopId: cookies.id, name: "Cookie box", description: "", priceCents: 1200, available: true },
    ],
  },
] satisfies {
  profileId: string; orderId: string; reference: string;
  shop: PilotShop & { pickupWindow: PickupWindow }; menu: PilotMenuItem[];
}[];

export const pilotFixtureProfileIds = fixtures.map(({ profileId }) => profileId);

export function getOwnerPilotFixture(profileId: string) {
  const match = fixtures.find((fixture) => fixture.profileId === profileId);
  if (!match) return null;

  const { shop, menu } = match;
  const { location, timezone, startsAt, endsAt } = shop.pickupWindow;
  const [{ id: itemId, name, priceCents }] = menu;
  const order: PilotOrder = {
    id: match.orderId,
    shopId: shop.id,
    reference: match.reference,
    status: "placed",
    customerName: "Example customer",
    customerPhone: "+12025550101",
    contactConsent: true,
    totalCents: priceCents,
    currency: "USD",
    paymentMethod: "pay_at_pickup",
    pickup: { location, timezone, startsAt, endsAt },
    placedAt: "2030-06-01T09:00:00-04:00",
    acceptedAt: null,
    readyAt: null,
    completedAt: null,
    cancelledAt: null,
    lines: [{ itemId, name, qty: 1, unitPriceCents: priceCents }],
  };
  return structuredClone({ shop, menu, orders: [order] });
}

export function getPilotStorefrontFixture(slug: string, now = new Date()): PilotStorefront | null {
  const match = fixtures.find(({ shop }) => shop.slug === slug && shop.published);
  if (!match) return null;

  const { shop, menu } = match;
  const { pickupWindow } = shop;
  return {
    slug: shop.slug,
    name: shop.name,
    pickupWindow: { ...pickupWindow },
    responseMinutes: shop.responseMinutes,
    acceptingOrders: !shop.paused && now.getTime() < Date.parse(pickupWindow.cutoffAt),
    currency: "USD",
    paymentMethod: "pay_at_pickup",
    items: menu.filter(({ available }) => available).map(({ id, name, description, priceCents }) => ({
      id, name, description, priceCents,
    })),
  };
}

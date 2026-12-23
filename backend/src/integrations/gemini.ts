import { GoogleGenAI } from '@google/genai';
import { env, getIntegrationStatus } from '../config/env';
import { Category, Coupon, FoodItem, Restaurant } from '../models';
import { logger } from '../utilities/logger';

interface AssistantContext {
  restaurantName: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  email: string;
  isContactConfigured: boolean;
  openingHours: Array<{ day: string; hours: string; isOpen: boolean }>;
  categories: string[];
  dishes: Array<{
    name: string;
    category: string;
    priceInr: number;
    isVeg: boolean;
    isAvailable: boolean;
    isPopular: boolean;
    isRecommended: boolean;
    description: string;
    preparationTimeMins: number;
  }>;
  activeCoupons: Array<{
    code: string;
    title: string;
    description?: string;
    discountType: string;
    discountValue: number;
    minOrderAmountInr: number;
  }>;
}

async function buildGroundedContext(): Promise<AssistantContext> {
  const [restaurant, categories, items, coupons] = await Promise.all([
    Restaurant.findOne({ slug: 'atithi-latur' }).lean(),
    Category.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    FoodItem.find().populate('categoryId', 'name').lean(),
    Coupon.find({
      isActive: true,
      startDate: { $lte: new Date() },
      endDate: { $gte: new Date() },
    }).lean(),
  ]);

  return {
    restaurantName: restaurant?.name || 'Atithi Restaurant',
    city: restaurant?.city || 'Latur',
    state: restaurant?.state || 'Maharashtra',
    address: restaurant?.address || 'Not yet configured in restaurant settings',
    phone: restaurant?.phone || 'Not yet configured in restaurant settings',
    email: restaurant?.email || 'Not yet configured in restaurant settings',
    isContactConfigured: Boolean(restaurant?.isContactConfigured),
    openingHours: restaurant?.openingHours || [],
    categories: categories.map((c) => c.name),
    dishes: items.map((item) => ({
      name: item.name,
      category:
        typeof item.categoryId === 'object' && item.categoryId && 'name' in item.categoryId
          ? String((item.categoryId as { name: string }).name)
          : 'Menu',
      priceInr: item.priceInr,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      isPopular: item.isPopular,
      isRecommended: item.isRecommended,
      description: item.description,
      preparationTimeMins: item.preparationTimeMins,
    })),
    activeCoupons: coupons.map((c) => ({
      code: c.code,
      title: c.title,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderAmountInr: c.minOrderAmountInr,
    })),
  };
}

function isMutatingActionRequest(message: string): boolean {
  const lower = message.toLowerCase();
  const blockedPhrases = [
    'refund',
    'process payment',
    'charge my card',
    'mark as paid',
    'cancel my order',
    'modify order',
    'change order status',
    'override price',
    'apply free',
  ];
  return blockedPhrases.some((phrase) => lower.includes(phrase));
}

function deterministicGroundedReply(question: string, ctx: AssistantContext): string {
  const q = question.toLowerCase();
  const available = ctx.dishes.filter((d) => d.isAvailable);

  if (isMutatingActionRequest(q)) {
    return 'For security, I cannot execute payments, issue refunds, or modify existing orders directly. Please use the checkout page, order tracking view, or contact our restaurant staff for assistance.';
  }

  if (q.includes('popular') || q.includes('best') || q.includes('recommend')) {
    const popular = available.filter((d) => d.isPopular || d.isRecommended);
    if (popular.length === 0) {
      return 'There are currently no dishes marked as popular in our menu database.';
    }
    const list = popular
      .slice(0, 8)
      .map((d) => `• ${d.name} (${d.category}) — ₹${d.priceInr} (${d.isVeg ? 'Veg' : 'Non-Veg'})`)
      .join('\n');
    return `Here are our popular and chef-recommended dishes currently available at ${ctx.restaurantName}:\n${list}`;
  }

  if (q.includes('vegetarian') || q.includes('veg ')) {
    const vegDishes = available.filter((d) => d.isVeg);
    if (vegDishes.length === 0) {
      return 'No vegetarian dishes are currently marked available.';
    }
    const list = vegDishes
      .slice(0, 12)
      .map((d) => `• ${d.name} (${d.category}) — ₹${d.priceInr}`)
      .join('\n');
    return `Available vegetarian options at ${ctx.restaurantName} (${vegDishes.length} dishes):\n${list}`;
  }

  if (q.includes('offer') || q.includes('coupon') || q.includes('discount')) {
    if (ctx.activeCoupons.length === 0) {
      return 'There are currently no active promotional coupons in the system.';
    }
    const list = ctx.activeCoupons
      .map(
        (c) =>
          `• Code ${c.code}: ${c.title} (${
            c.discountType === 'PERCENTAGE' ? `${c.discountValue}% off` : `₹${c.discountValue} off`
          }${c.minOrderAmountInr > 0 ? `, min order ₹${c.minOrderAmountInr}` : ''})`
      )
      .join('\n');
    return `Active offers currently configured:\n${list}`;
  }

  if (q.includes('where') || q.includes('location') || q.includes('address')) {
    if (!ctx.isContactConfigured) {
      return `${ctx.restaurantName} is in ${ctx.city}, ${ctx.state}. Exact street address is currently set to: "${ctx.address}" (pending confirmation in Admin Settings).`;
    }
    return `${ctx.restaurantName} is located at: ${ctx.address}, ${ctx.city}, ${ctx.state}.`;
  }

  if (q.includes('hour') || q.includes('open') || q.includes('timing') || q.includes('close')) {
    if (ctx.openingHours.length === 0) {
      return 'Opening hours have not been configured in Restaurant Settings yet.';
    }
    const lines = ctx.openingHours
      .map((h) => `• ${h.day}: ${h.isOpen ? h.hours : 'Closed'}`)
      .join('\n');
    const note = ctx.isContactConfigured
      ? ''
      : '\n(Note: Store timings can be updated anytime from the Admin Settings panel.)';
    return `Configured opening hours for ${ctx.restaurantName}:\n${lines}${note}`;
  }

  if (q.includes('reserv') || q.includes('banquet') || q.includes('book') || q.includes('table')) {
    return `For dine-in tables, simply scan the QR code on your table to open our digital menu and order directly. For group dining or banquet bookings, you can submit an enquiry through our Reservations / Banquet Enquiry form on the website${
      ctx.isContactConfigured ? ` or call us at ${ctx.phone}` : ''
    }.`;
  }

  // Check if asking about a specific dish price or availability
  const matchedDishes = ctx.dishes.filter((d) =>
    q.split(/\s+/).some((word) => word.length > 3 && d.name.toLowerCase().includes(word))
  );
  if (matchedDishes.length > 0) {
    const lines = matchedDishes
      .slice(0, 6)
      .map(
        (d) =>
          `• ${d.name} — ₹${d.priceInr} (${d.isVeg ? 'Veg' : 'Non-Veg'}, ${
            d.isAvailable ? `Available, ~${d.preparationTimeMins} mins` : 'Currently Unavailable'
          })`
      )
      .join('\n');
    return `Here is what I found on our live menu:\n${lines}`;
  }

  if (q.includes('menu') || q.includes('food') || q.includes('available') || q.includes('dish')) {
    const list = available
      .slice(0, 12)
      .map((d) => `• ${d.name} (${d.category}) — ₹${d.priceInr}`)
      .join('\n');
    return `We currently have ${available.length} dishes available across ${ctx.categories.join(', ')}.\nSample from our live menu:\n${list}`;
  }

  return `Welcome to ${ctx.restaurantName}, ${ctx.city}! I can answer questions using our live restaurant database about available dishes, prices in INR, vegetarian options, popular picks, active offers, opening hours, location, and table reservations.`;
}

export async function askRestaurantAssistant(params: {
  message: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
}): Promise<{
  reply: string;
  mode: 'GEMINI_LIVE' | 'GROUNDED_FALLBACK';
  groundedItemCount: number;
}> {
  const ctx = await buildGroundedContext();

  if (isMutatingActionRequest(params.message)) {
    return {
      reply:
        'For security, I cannot execute payments, issue refunds, or directly modify orders. Please use the Checkout or Order Tracking page, or speak with our restaurant staff.',
      mode: getIntegrationStatus().gemini.configured ? 'GEMINI_LIVE' : 'GROUNDED_FALLBACK',
      groundedItemCount: ctx.dishes.length,
    };
  }

  const geminiConfigured = getIntegrationStatus().gemini.configured;
  if (!geminiConfigured) {
    return {
      reply: deterministicGroundedReply(params.message, ctx),
      mode: 'GROUNDED_FALLBACK',
      groundedItemCount: ctx.dishes.length,
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const systemInstruction = `You are the official AI Hospitality Assistant for ${ctx.restaurantName} in ${ctx.city}, ${ctx.state}.
STRICT GROUNDING RULES:
1. Answer ONLY using the live database JSON provided below. NEVER invent prices, dishes, offers, opening hours, or contact details.
2. If isContactConfigured is false, explicitly mention that address/phone/hours shown are configurable placeholders awaiting admin confirmation.
3. NEVER execute payments, issue refunds, cancel orders, or promise unauthorized order modifications. Direct guests to the Checkout/Tracking UI or restaurant staff.
4. Format currency in INR (₹) cleanly and be warm, concise, and helpful.

LIVE DATABASE CONTEXT:
${JSON.stringify(ctx)}`;

    const contents = [
      ...(params.history || []).slice(-6).map((h) => ({
        role: h.role,
        parts: [{ text: h.text }],
      })),
      { role: 'user' as const, parts: [{ text: params.message }] },
    ];

    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents,
      config: {
        systemInstruction,
        temperature: 0.2,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    return {
      reply: text,
      mode: 'GEMINI_LIVE',
      groundedItemCount: ctx.dishes.length,
    };
  } catch (err) {
    logger.error('Gemini API request failed; using DB-grounded fallback', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return {
      reply: deterministicGroundedReply(params.message, ctx),
      mode: 'GROUNDED_FALLBACK',
      groundedItemCount: ctx.dishes.length,
    };
  }
}

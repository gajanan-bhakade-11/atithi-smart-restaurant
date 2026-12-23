import bcrypt from 'bcryptjs';
import { CouponType, TableStatus, UserRole } from '@atithi/shared';
import {
  AddOn,
  Category,
  Coupon,
  FoodItem,
  InventoryItem,
  QRToken,
  Restaurant,
  Role,
  Table,
  User,
} from '../models';
import { generateSecureToken, hashToken } from '../utilities/crypto';
import { logger } from '../utilities/logger';

export async function ensureSeedData(options?: { forceReset?: boolean }) {
  if (options?.forceReset) {
    await Promise.all([
      Role.deleteMany({}),
      User.deleteMany({}),
      Restaurant.deleteMany({}),
      Table.deleteMany({}),
      QRToken.deleteMany({}),
      Category.deleteMany({}),
      AddOn.deleteMany({}),
      FoodItem.deleteMany({}),
      Coupon.deleteMany({}),
      InventoryItem.deleteMany({}),
    ]);
  }

  const existingRestaurant = await Restaurant.findOne({ slug: 'atithi-latur' });
  if (existingRestaurant && !options?.forceReset) {
    return { seeded: false };
  }

  // 1. Roles
  const roleDefinitions: Array<{ name: UserRole; description: string; permissions: string[] }> = [
    {
      name: UserRole.SUPER_ADMIN,
      description: 'Full platform, financial, staff, and configuration authority',
      permissions: ['*'],
    },
    {
      name: UserRole.RESTAURANT_ADMIN,
      description: 'Full restaurant operations, menu, payments, tables, and analytics',
      permissions: ['admin:*', 'kitchen:*'],
    },
    {
      name: UserRole.MANAGER,
      description: 'Floor, order, table, review, and inventory operations',
      permissions: ['orders:*', 'tables:*', 'menu:read', 'reviews:*', 'inventory:*'],
    },
    {
      name: UserRole.KITCHEN_STAFF,
      description: 'Kitchen Display System access and dish availability toggles',
      permissions: ['kitchen:read', 'orders:prepare', 'menu:availability'],
    },
    {
      name: UserRole.CUSTOMER,
      description: 'Dine-in guest ordering, tracking, and feedback',
      permissions: ['menu:read', 'cart:*', 'orders:create', 'reviews:create'],
    },
  ];

  const roleMap = new Map<UserRole, string>();
  for (const r of roleDefinitions) {
    const doc = await Role.findOneAndUpdate(
      { name: r.name },
      { $setOnInsert: r },
      { upsert: true, new: true }
    );
    roleMap.set(r.name, String(doc._id));
  }

  // 2. Staff Users (Development Seed Accounts — change passwords immediately in production)
  const defaultPassword = process.env.SEED_ADMIN_PASSWORD || 'AtithiAdmin@2026';
  const kitchenPassword = process.env.SEED_KITCHEN_PASSWORD || 'AtithiKitchen@2026';
  const adminHash = await bcrypt.hash(defaultPassword, 10);
  const kitchenHash = await bcrypt.hash(kitchenPassword, 10);

  const staffAccounts = [
    {
      name: 'Atithi Super Admin',
      email: 'admin@atithi.local',
      phone: '9000000001',
      passwordHash: adminHash,
      roleName: UserRole.SUPER_ADMIN,
    },
    {
      name: 'Floor Manager',
      email: 'manager@atithi.local',
      phone: '9000000002',
      passwordHash: adminHash,
      roleName: UserRole.MANAGER,
    },
    {
      name: 'Atithi Kitchen Head',
      email: 'kitchen@atithi.local',
      phone: '9000000003',
      passwordHash: kitchenHash,
      roleName: UserRole.KITCHEN_STAFF,
    },
  ];

  for (const acc of staffAccounts) {
    await User.findOneAndUpdate(
      { email: acc.email },
      {
        $setOnInsert: {
          ...acc,
          roleId: roleMap.get(acc.roleName),
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
  }

  // 3. Configurable Restaurant Profile (no invented unverified claims)
  await Restaurant.findOneAndUpdate(
    { slug: 'atithi-latur' },
    {
      $setOnInsert: {
        slug: 'atithi-latur',
        name: 'Atithi Restaurant',
        tagline: 'Warm Indian Hospitality & QR-Smart Dining in Latur',
        city: 'Latur',
        state: 'Maharashtra',
        country: 'India',
        address: 'Configurable Address — Update in Admin Settings, Latur, Maharashtra',
        phone: 'Configure Phone in Admin Settings',
        email: 'configure-email@atithi.example',
        openingHours: [
          { day: 'Monday – Friday', hours: 'Sample: 11:00 AM – 11:00 PM (Configure in Admin)', isOpen: true },
          { day: 'Saturday – Sunday', hours: 'Sample: 11:00 AM – 11:30 PM (Configure in Admin)', isOpen: true },
        ],
        gstRatePercent: 5,
        serviceChargePercent: 0,
        currency: 'INR',
        aboutSummary:
          'Atithi Restaurant brings thoughtful Indian culinary craft and seamless digital table service to Latur, Maharashtra. Guests scan their table QR code to explore curated dishes, customize spice and portion preferences, pay securely, and follow every kitchen milestone live.',
        whyChoosePoints: [
          {
            title: 'Freshly Prepared to Order',
            description: 'Each dish enters the kitchen display queue immediately upon confirmation with live preparation timing.',
          },
          {
            title: 'Zero-Friction QR Table Ordering',
            description: 'Verified table QR tokens connect your table directly to our live kitchen without app downloads or forced sign-ups.',
          },
          {
            title: 'Transparent Billing & Secure Payments',
            description: 'Itemized GST calculation and Razorpay-secured online checkout or convenient pay-at-counter.',
          },
          {
            title: 'Diverse Multi-Cuisine Kitchen',
            description: 'From North and South Indian classics to wood-fired style pizzas, Chinese wok favourites, and artisanal desserts.',
          },
        ],
        galleryImages: [
          { url: '/images/hero-dining.jpg', caption: 'Atithi Dining Ambience' },
          { url: '/images/north-indian-thali.jpg', caption: 'Signature North Indian Specialties' },
          { url: '/images/paneer-tikka.jpg', caption: 'Charcoal Tandoor Starters' },
          { url: '/images/masala-dosa.jpg', caption: 'Crisp South Indian Classics' },
        ],
        isContactConfigured: false,
        isSampleData: true,
      },
    },
    { upsert: true, new: true }
  );

  // 4. Tables & Active QR Tokens (T01 - T08)
  for (let i = 1; i <= 8; i++) {
    const code = `T${String(i).padStart(2, '0')}`;
    const table = await Table.findOneAndUpdate(
      { tableNumber: code },
      {
        $setOnInsert: {
          tableNumber: code,
          displayName: `Table ${String(i).padStart(2, '0')}`,
          capacity: i <= 4 ? 4 : i <= 6 ? 6 : 8,
          zone: i <= 5 ? 'Main Dining' : 'Family Lounge',
          status: TableStatus.AVAILABLE,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    const hasToken = await QRToken.exists({ tableId: table._id, status: 'ACTIVE' });
    if (!hasToken) {
      const rawToken = generateSecureToken(24);
      await QRToken.create({
        tableId: table._id,
        tableNumber: table.tableNumber,
        token: rawToken,
        tokenHash: hashToken(rawToken),
        status: 'ACTIVE',
      });
    }
  }

  // 5. All 11 Requested Categories
  const categorySpecs = [
    { name: 'Starters', slug: 'starters', description: 'Crisp tandoor, kebab, and appetizer plates', imageUrl: '/images/paneer-tikka.jpg', displayOrder: 1 },
    { name: 'North Indian', slug: 'north-indian', description: 'Rich gravies, slow-simmered dals, and royal curries', imageUrl: '/images/north-indian-thali.jpg', displayOrder: 2 },
    { name: 'South Indian', slug: 'south-indian', description: 'Crisp dosas, uttapam, and filter coffee traditions', imageUrl: '/images/masala-dosa.jpg', displayOrder: 3 },
    { name: 'Chinese', slug: 'chinese', description: 'Wok-tossed noodles, Manchurian, and fried rice', imageUrl: '/images/hakka-noodles.svg', displayOrder: 4 },
    { name: 'Main Course', slug: 'main-course', description: 'Hearty chef signature entrees and seasonal specials', imageUrl: '/images/north-indian-thali.jpg', displayOrder: 5 },
    { name: 'Breads', slug: 'breads', description: 'Clay-oven naan, tandoori roti, and stuffed kulcha', imageUrl: '/images/garlic-naan.svg', displayOrder: 6 },
    { name: 'Rice', slug: 'rice', description: 'Aromatic dum biryani, jeera rice, and pulao', imageUrl: '/images/veg-biryani.jpg', displayOrder: 7 },
    { name: 'Pizza', slug: 'pizza', description: 'Hand-stretched crust with fresh toppings and mozzarella', imageUrl: '/images/artisan-pizza.svg', displayOrder: 8 },
    { name: 'Pasta', slug: 'pasta', description: 'Creamy Alfredo, tangy Arrabbiata, and baked penne', imageUrl: '/images/creamy-pasta.svg', displayOrder: 9 },
    { name: 'Desserts', slug: 'desserts', description: 'Warm Indian mithai, gulab jamun, and chilled treats', imageUrl: '/images/gulab-jamun-lassi.jpg', displayOrder: 10 },
    { name: 'Beverages', slug: 'beverages', description: 'Fresh lassi, masala chai, mocktails, and coolers', imageUrl: '/images/gulab-jamun-lassi.jpg', displayOrder: 11 },
  ];

  const catMap = new Map<string, string>();
  for (const cat of categorySpecs) {
    const doc = await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: { ...cat, isActive: true, isSampleData: true } },
      { upsert: true, new: true }
    );
    catMap.set(cat.slug, String(doc._id));
  }

  // 6. Add-ons
  const addOnSpecs = [
    { name: 'Extra Amul Butter', description: 'Rich butter dollop served warm', priceInr: 35, isVeg: true },
    { name: 'Roasted Masala Papad', description: 'Crisp lentil papad with onion-tomato chaat', priceInr: 45, isVeg: true },
    { name: 'Boondi Raita Cup', description: 'Chilled spiced yogurt with crisp boondi', priceInr: 65, isVeg: true },
    { name: 'Extra Mozzarella Cheese', description: 'Generous melted cheese topping', priceInr: 60, isVeg: true },
    { name: 'Schezwan Dip', description: 'House-made fiery chili garlic dip', priceInr: 30, isVeg: true },
  ];

  const addOnIds: string[] = [];
  for (const ao of addOnSpecs) {
    const doc = await AddOn.findOneAndUpdate(
      { name: ao.name },
      { $setOnInsert: { ...ao, isAvailable: true } },
      { upsert: true, new: true }
    );
    addOnIds.push(String(doc._id));
  }

  // 7. Sample Menu Dishes (Clearly flagged isSampleData: true; configurable via Admin Dashboard)
  const sampleDishes = [
    {
      name: 'Charcoal Paneer Tikka',
      slug: 'charcoal-paneer-tikka',
      description: 'Cottage cheese cubes marinated in hung curd, Kashmiri chili, and roasted cumin, grilled in our clay tandoor.',
      categorySlug: 'starters',
      priceInr: 260,
      imageUrl: '/images/paneer-tikka.jpg',
      isVeg: true,
      preparationTimeMins: 16,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Tandoor', 'Protein Rich', 'Sample'],
    },
    {
      name: 'Crispy Veg Manchurian Dry',
      slug: 'crispy-veg-manchurian-dry',
      description: 'Golden vegetable dumplings tossed with ginger, garlic, spring onions, and dark soy glaze.',
      categorySlug: 'starters',
      priceInr: 210,
      imageUrl: '/images/hakka-noodles.svg',
      isVeg: true,
      preparationTimeMins: 15,
      isPopular: false,
      isRecommended: true,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Crispy', 'Sample'],
    },
    {
      name: 'Hara Bhara Kebab',
      slug: 'hara-bhara-kebab',
      description: 'Pan-seared spinach, green pea, and potato medallions stuffed with spiced cashew.',
      categorySlug: 'starters',
      priceInr: 220,
      imageUrl: '/images/paneer-tikka.jpg',
      isVeg: true,
      preparationTimeMins: 14,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'MILD' as const,
      tags: ['Starter', 'Sample'],
    },
    {
      name: 'Paneer Butter Masala',
      slug: 'paneer-butter-masala',
      description: 'Velvety tomato-cashew gravy finished with kasuri methi, cream, and soft paneer cubes.',
      categorySlug: 'north-indian',
      priceInr: 290,
      imageUrl: '/images/north-indian-thali.jpg',
      isVeg: true,
      preparationTimeMins: 18,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MILD' as const,
      tags: ['Bestseller', 'Sample'],
    },
    {
      name: 'Dal Tadka Lasooni',
      slug: 'dal-tadka-lasooni',
      description: 'Yellow lentils tempered with roasted garlic, cumin seeds, whole red chilies, and ghee.',
      categorySlug: 'north-indian',
      priceInr: 210,
      imageUrl: '/images/north-indian-thali.jpg',
      isVeg: true,
      preparationTimeMins: 14,
      isPopular: true,
      isRecommended: false,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Comfort', 'Sample'],
    },
    {
      name: 'Kaju Curry',
      slug: 'kaju-curry',
      description: 'Roasted whole cashews simmered in a rich saffron-infused onion tomato masala.',
      categorySlug: 'north-indian',
      priceInr: 320,
      imageUrl: '/images/north-indian-thali.jpg',
      isVeg: true,
      preparationTimeMins: 20,
      isPopular: false,
      isRecommended: true,
      spiceLevel: 'MILD' as const,
      tags: ['Rich Gravy', 'Sample'],
    },
    {
      name: 'Ghee Roast Masala Dosa',
      slug: 'ghee-roast-masala-dosa',
      description: 'Golden fermented crepe roasted in pure ghee with spiced potato bhaji, coconut chutney, and sambar.',
      categorySlug: 'south-indian',
      priceInr: 160,
      imageUrl: '/images/masala-dosa.jpg',
      isVeg: true,
      preparationTimeMins: 12,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MILD' as const,
      tags: ['South Indian', 'Sample'],
    },
    {
      name: 'Mysore Onion Uttapam',
      slug: 'mysore-onion-uttapam',
      description: 'Thick savory rice-lentil pancake topped with caramelized onions, chilies, and coriander.',
      categorySlug: 'south-indian',
      priceInr: 150,
      imageUrl: '/images/masala-dosa.jpg',
      isVeg: true,
      preparationTimeMins: 14,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Tiffin', 'Sample'],
    },
    {
      name: 'Veg Hakka Noodles',
      slug: 'veg-hakka-noodles',
      description: 'High-flame wok-tossed noodles with julienned bell peppers, cabbage, carrots, and light soy.',
      categorySlug: 'chinese',
      priceInr: 220,
      imageUrl: '/images/hakka-noodles.svg',
      isVeg: true,
      preparationTimeMins: 15,
      isPopular: true,
      isRecommended: false,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Wok', 'Sample'],
    },
    {
      name: 'Burnt Garlic Fried Rice',
      slug: 'burnt-garlic-fried-rice',
      description: 'Fragrant long-grain rice tossed with crisp golden garlic chips and seasonal greens.',
      categorySlug: 'chinese',
      priceInr: 230,
      imageUrl: '/images/hakka-noodles.svg',
      isVeg: true,
      preparationTimeMins: 15,
      isPopular: false,
      isRecommended: true,
      spiceLevel: 'MILD' as const,
      tags: ['Wok', 'Sample'],
    },
    {
      name: 'Atithi Special Maharaja Thali',
      slug: 'atithi-special-maharaja-thali',
      description: 'Complete curated platter featuring paneer gravy, seasonal veg, dal, jeera rice, 2 butter naan, raita, papad, and dessert.',
      categorySlug: 'main-course',
      priceInr: 380,
      imageUrl: '/images/north-indian-thali.jpg',
      isVeg: true,
      preparationTimeMins: 22,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Signature', 'Complete Meal', 'Sample'],
    },
    {
      name: 'Veg Kolhapuri',
      slug: 'veg-kolhapuri',
      description: 'Mixed garden vegetables cooked in bold roasted-coconut and Maharashtra chili masala.',
      categorySlug: 'main-course',
      priceInr: 250,
      imageUrl: '/images/north-indian-thali.jpg',
      isVeg: true,
      preparationTimeMins: 18,
      isPopular: false,
      isRecommended: true,
      spiceLevel: 'SPICY' as const,
      tags: ['Spicy', 'Regional', 'Sample'],
    },
    {
      name: 'Butter Garlic Naan',
      slug: 'butter-garlic-naan',
      description: 'Soft tandoor-baked leavened flatbread brushed with chopped garlic, coriander, and butter.',
      categorySlug: 'breads',
      priceInr: 75,
      imageUrl: '/images/garlic-naan.svg',
      isVeg: true,
      preparationTimeMins: 8,
      isPopular: true,
      isRecommended: false,
      spiceLevel: 'NONE' as const,
      tags: ['Tandoor', 'Sample'],
    },
    {
      name: 'Tandoori Butter Roti',
      slug: 'tandoori-butter-roti',
      description: 'Crisp whole-wheat clay-oven flatbread finished with melted butter.',
      categorySlug: 'breads',
      priceInr: 40,
      imageUrl: '/images/garlic-naan.svg',
      isVeg: true,
      preparationTimeMins: 7,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'NONE' as const,
      tags: ['Whole Wheat', 'Sample'],
    },
    {
      name: 'Subz Dum Biryani',
      slug: 'subz-dum-biryani',
      description: 'Slow-cooked saffron basmati rice layered with marinated vegetables, mint, caramelized onions, and raita.',
      categorySlug: 'rice',
      priceInr: 270,
      imageUrl: '/images/veg-biryani.jpg',
      isVeg: true,
      preparationTimeMins: 20,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Dum', 'Aromatic', 'Sample'],
    },
    {
      name: 'Jeera Basmati Rice',
      slug: 'jeera-basmati-rice',
      description: 'Fluffy aged basmati rice tempered with roasted cumin and ghee.',
      categorySlug: 'rice',
      priceInr: 170,
      imageUrl: '/images/veg-biryani.jpg',
      isVeg: true,
      preparationTimeMins: 12,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'NONE' as const,
      tags: ['Classic', 'Sample'],
    },
    {
      name: 'Tandoori Paneer Craft Pizza',
      slug: 'tandoori-paneer-craft-pizza',
      description: '9-inch stone-baked crust topped with San Marzano style tomato sauce, smoky paneer, red onions, and mozzarella.',
      categorySlug: 'pizza',
      priceInr: 340,
      imageUrl: '/images/artisan-pizza.svg',
      isVeg: true,
      preparationTimeMins: 18,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MEDIUM' as const,
      tags: ['Fusion', 'Sample'],
    },
    {
      name: 'Classic Margherita Pizza',
      slug: 'classic-margherita-pizza',
      description: 'Hand-stretched dough, basil tomato sauce, and generous fresh mozzarella.',
      categorySlug: 'pizza',
      priceInr: 270,
      imageUrl: '/images/artisan-pizza.svg',
      isVeg: true,
      preparationTimeMins: 16,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'NONE' as const,
      tags: ['Classic', 'Sample'],
    },
    {
      name: 'Creamy Truffle Mushroom Alfredo',
      slug: 'creamy-alfredo-pasta',
      description: 'Penne pasta folded in velvety parmesan garlic cream sauce with bell peppers, olives, and toasted garlic bread.',
      categorySlug: 'pasta',
      priceInr: 290,
      imageUrl: '/images/creamy-pasta.svg',
      isVeg: true,
      preparationTimeMins: 16,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'MILD' as const,
      tags: ['Creamy', 'Sample'],
    },
    {
      name: 'Penne Arrabbiata',
      slug: 'penne-arrabbiata',
      description: 'Al-dente penne tossed in fiery herb-roasted tomato chili sauce with black olives.',
      categorySlug: 'pasta',
      priceInr: 260,
      imageUrl: '/images/creamy-pasta.svg',
      isVeg: true,
      preparationTimeMins: 15,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'SPICY' as const,
      tags: ['Tangy', 'Sample'],
    },
    {
      name: 'Warm Saffron Gulab Jamun (2 Pcs)',
      slug: 'warm-saffron-gulab-jamun',
      description: 'Melt-in-mouth khoya dumplings soaked in warm cardamom and saffron rose syrup.',
      categorySlug: 'desserts',
      priceInr: 120,
      imageUrl: '/images/gulab-jamun-lassi.jpg',
      isVeg: true,
      preparationTimeMins: 8,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'NONE' as const,
      tags: ['Sweet', 'Traditional', 'Sample'],
    },
    {
      name: 'Sizzling Chocolate Brownie',
      slug: 'sizzling-chocolate-brownie',
      description: 'Rich dark chocolate walnut brownie served warm with vanilla bean scoop and fudge drizzle.',
      categorySlug: 'desserts',
      priceInr: 190,
      imageUrl: '/images/gulab-jamun-lassi.jpg',
      isVeg: true,
      preparationTimeMins: 12,
      isPopular: false,
      isRecommended: true,
      spiceLevel: 'NONE' as const,
      tags: ['Dessert', 'Sample'],
    },
    {
      name: 'Kesar Mango Lassi',
      slug: 'kesar-mango-lassi',
      description: 'Chilled churned yogurt blended with Alphonso mango pulp, saffron strands, and pistachio slivers.',
      categorySlug: 'beverages',
      priceInr: 130,
      imageUrl: '/images/gulab-jamun-lassi.jpg',
      isVeg: true,
      preparationTimeMins: 6,
      isPopular: true,
      isRecommended: true,
      spiceLevel: 'NONE' as const,
      tags: ['Chilled', 'Signature', 'Sample'],
    },
    {
      name: 'Fresh Mint Masala Nimbu Soda',
      slug: 'fresh-mint-masala-nimbu-soda',
      description: 'Sparkling lime cooler muddled with garden mint, roasted cumin, and black salt.',
      categorySlug: 'beverages',
      priceInr: 95,
      imageUrl: '/images/gulab-jamun-lassi.jpg',
      isVeg: true,
      preparationTimeMins: 5,
      isPopular: false,
      isRecommended: false,
      spiceLevel: 'NONE' as const,
      tags: ['Refresher', 'Sample'],
    },
  ];

  for (const dish of sampleDishes) {
    const categoryId = catMap.get(dish.categorySlug);
    if (!categoryId) continue;

    await FoodItem.findOneAndUpdate(
      { slug: dish.slug },
      {
        $setOnInsert: {
          name: dish.name,
          slug: dish.slug,
          description: dish.description,
          categoryId,
          priceInr: dish.priceInr,
          imageUrl: dish.imageUrl,
          isVeg: dish.isVeg,
          isAvailable: true,
          preparationTimeMins: dish.preparationTimeMins,
          isPopular: dish.isPopular,
          isRecommended: dish.isRecommended,
          spiceLevel: dish.spiceLevel,
          addOns: addOnIds.slice(0, 3),
          customizationOptions: [
            {
              name: 'Spice Preference',
              required: false,
              multiSelect: false,
              options: [
                { label: 'Regular', extraPriceInr: 0 },
                { label: 'Less Spicy', extraPriceInr: 0 },
                { label: 'Extra Spicy', extraPriceInr: 0 },
              ],
            },
            {
              name: 'Portion',
              required: false,
              multiSelect: false,
              options: [
                { label: 'Standard', extraPriceInr: 0 },
                { label: 'Family Share (+₹90)', extraPriceInr: 90 },
              ],
            },
          ],
          tags: dish.tags,
          isSampleData: true,
        },
      },
      { upsert: true, new: true }
    );
  }

  // 8. Sample Promotional Coupons
  const now = new Date();
  const nextYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
  const sampleCoupons = [
    {
      code: 'ATITHI10',
      title: '10% Welcome Dine-In Privilege (Sample)',
      description: 'Sample offer: Enjoy 10% off up to ₹150 on orders above ₹400.',
      discountType: CouponType.PERCENTAGE,
      discountValue: 10,
      maxDiscountInr: 150,
      minOrderAmountInr: 400,
      startDate: now,
      endDate: nextYear,
      isActive: true,
      isSampleData: true,
    },
    {
      code: 'FEAST50',
      title: 'Flat ₹50 Off Family Table Offer (Sample)',
      description: 'Sample offer: Flat ₹50 instant savings on orders ₹350 or more.',
      discountType: CouponType.FIXED,
      discountValue: 50,
      maxDiscountInr: null,
      minOrderAmountInr: 350,
      startDate: now,
      endDate: nextYear,
      isActive: true,
      isSampleData: true,
    },
  ];

  for (const c of sampleCoupons) {
    await Coupon.findOneAndUpdate(
      { code: c.code },
      { $setOnInsert: c },
      { upsert: true, new: true }
    );
  }

  // 9. Kitchen Inventory Staples
  const inventoryStaples = [
    { name: 'Fresh Malai Paneer', sku: 'ING-PANEER-01', unit: 'kg', currentStock: 18, minStockThreshold: 5, costPerUnitInr: 360, category: 'Dairy' },
    { name: 'Aged Basmati Rice', sku: 'ING-RICE-01', unit: 'kg', currentStock: 45, minStockThreshold: 12, costPerUnitInr: 115, category: 'Grains' },
    { name: 'Pure Amul Butter', sku: 'ING-BUTTER-01', unit: 'kg', currentStock: 9, minStockThreshold: 3, costPerUnitInr: 540, category: 'Dairy' },
    { name: 'Mozzarella Shredded', sku: 'ING-CHEESE-01', unit: 'kg', currentStock: 6, minStockThreshold: 4, costPerUnitInr: 490, category: 'Dairy' },
    { name: 'Alphonso Mango Pulp', sku: 'ING-MANGO-01', unit: 'liters', currentStock: 10, minStockThreshold: 3, costPerUnitInr: 220, category: 'Beverages' },
  ];

  for (const inv of inventoryStaples) {
    await InventoryItem.findOneAndUpdate(
      { sku: inv.sku },
      { $setOnInsert: { ...inv, isLowStock: inv.currentStock <= inv.minStockThreshold } },
      { upsert: true, new: true }
    );
  }

  logger.info('Seeded Atithi Smart Restaurant database with configurable sample data');
  return { seeded: true };
}

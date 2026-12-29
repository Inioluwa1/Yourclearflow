const EXPENSE_RULES: { category: string; keywords: string[] }[] = [
  {
    category: 'Transport',
    keywords: [
      'uber', 'bolt', 'lyft', 'indrive', 'taxi', 'cab', 'bus', 'brt', 'train', 'metro',
      'subway', 'fuel', 'petrol', 'diesel', 'gas station', 'parking', 'toll', 'ferry',
      'ride', 'commute', 'fare', 'keke', 'okada', 'bike', 'car wash', 'mechanic',
      'tyre', 'tire', 'transport', 'shuttle', 'scooter',
    ],
  },
  {
    category: 'Food & Dining',
    keywords: [
      'food', 'lunch', 'dinner', 'breakfast', 'brunch', 'snack', 'grocery', 'groceries',
      'supermarket', 'market', 'restaurant', 'cafe', 'coffee', 'tea', 'starbucks', 'pizza',
      'burger', 'chicken', 'kfc', 'mcdonald', 'suya', 'shawarma', 'rice', 'bread',
      'drink', 'soda', 'water bottle', 'bakery', 'takeout', 'delivery', 'doordash',
      'ubereats', 'chowdeck', 'glovo', 'jumia food', 'meal', 'fruit', 'veg', 'milk',
      'egg', 'cooking', 'provisions', 'shoprite', 'walmart', 'tesco', 'sainsbury', 'aldi',
      'lidl', 'costco', 'target food', 'whole foods', 'trader joe',
    ],
  },
  {
    category: 'Housing & Rent',
    keywords: [
      'rent', 'mortgage', 'lease', 'landlord', 'apartment', 'estate fee', 'service charge',
      'hoa', 'housing', 'accommodation', 'property tax', 'house repair', 'plumber',
      'electrician', 'furniture', 'ikea', 'mattress',
    ],
  },
  {
    category: 'Utilities & Bills',
    keywords: [
      'electric', 'electricity', 'power', 'water bill', 'utility', 'utilities', 'wifi',
      'internet', 'broadband', 'data', 'airtime', 'recharge', 'mtn', 'airtel', 'glo',
      '9mobile', 'verizon', 'att', 't-mobile', 'vodafone', 'o2', 'ee', 'phone bill',
      'mobile bill', 'gas bill', 'heating', 'trash', 'sewage', 'cable', 'dstv', 'gotv',
      'startimes', 'nepa', 'phcn', 'ekedc', 'ikedc', 'prepaid meter', 'meter token',
      'bill', 'insurance', 'tax',
    ],
  },
  {
    category: 'Subscriptions',
    keywords: [
      'subscription', 'netflix', 'spotify', 'apple music', 'youtube', 'prime video',
      'disney', 'hulu', 'hbo', 'icloud', 'google one', 'dropbox', 'chatgpt', 'openai',
      'notion', 'adobe', 'canva', 'figma', 'github', 'patreon', 'substack', 'membership',
      'gym', 'planet fitness', 'monthly plan', 'annual plan',
    ],
  },
  {
    category: 'Health',
    keywords: [
      'health', 'hospital', 'clinic', 'doctor', 'dentist', 'dental', 'pharmacy', 'drug',
      'medicine', 'medication', 'pill', 'vitamin', 'therapy', 'therapist', 'lab test',
      'scan', 'x-ray', 'surgery', 'checkup', 'glasses', 'optician', 'medical', 'cvs',
      'walgreens', 'boots',
    ],
  },
  {
    category: 'Travel',
    keywords: [
      'flight', 'airline', 'airport', 'hotel', 'airbnb', 'booking.com', 'hostel', 'resort',
      'vacation', 'trip', 'travel', 'visa', 'passport', 'luggage', 'baggage', 'emirates',
      'delta', 'british airways', 'air peace',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'shop', 'shopping', 'amazon', 'jumia', 'konga', 'temu', 'shein', 'aliexpress',
      'ebay', 'clothes', 'clothing', 'shirt', 'jeans', 'dress', 'shoes', 'sneakers',
      'nike', 'adidas', 'zara', 'h&m', 'bag', 'watch', 'jewelry', 'mall', 'electronics',
      'phone', 'iphone', 'samsung', 'laptop', 'charger', 'headphones', 'gadget',
    ],
  },
  {
    category: 'Entertainment',
    keywords: [
      'movie', 'cinema', 'film', 'concert', 'show', 'ticket', 'event', 'festival', 'party',
      'club', 'bar', 'pub', 'lounge', 'game', 'gaming', 'playstation', 'xbox', 'steam',
      'nintendo', 'bowling', 'arcade', 'betting', 'sports', 'match', 'weekend out',
    ],
  },
  {
    category: 'Education',
    keywords: [
      'tuition', 'school', 'college', 'university', 'course', 'class', 'lesson', 'tutor',
      'book', 'textbook', 'notebook', 'stationery', 'exam', 'ielts', 'toefl', 'gre',
      'udemy', 'coursera', 'edx', 'workshop', 'seminar', 'training', 'certification',
    ],
  },
  {
    category: 'Personal Care',
    keywords: [
      'haircut', 'barber', 'salon', 'hair', 'braids', 'wig', 'nails', 'manicure',
      'pedicure', 'skincare', 'cosmetic', 'makeup', 'perfume', 'cologne', 'soap',
      'shampoo', 'lotion', 'spa', 'massage', 'laundry', 'dry clean', 'toiletries',
    ],
  },
  {
    category: 'Family & Gifts',
    keywords: [
      'gift', 'present', 'birthday', 'wedding', 'anniversary', 'family', 'mom', 'mother',
      'dad', 'father', 'sister', 'brother', 'parents', 'allowance', 'kids', 'baby',
      'diaper', 'toy', 'charity', 'donation', 'tithe', 'offering', 'church', 'mosque',
      'zakat', 'support',
    ],
  },
];

const INCOME_RULES: { category: string; keywords: string[] }[] = [
  {
    category: 'Salary',
    keywords: ['salary', 'payroll', 'paycheck', 'wage', 'wages', 'monthly pay', 'stipend'],
  },
  {
    category: 'Freelance',
    keywords: [
      'freelance', 'client', 'invoice', 'gig', 'contract', 'consulting', 'project payment',
      'upwork', 'fiverr', 'retainer', 'commission',
    ],
  },
  {
    category: 'Business',
    keywords: [
      'sales', 'sale', 'revenue', 'shop', 'store', 'customer', 'order', 'profit',
      'business', 'payout', 'stripe', 'paystack', 'flutterwave',
    ],
  },
  {
    category: 'Investment',
    keywords: [
      'dividend', 'interest', 'yield', 'stock', 'bond', 'etf', 'crypto', 'bitcoin',
      'tbill', 't-bill', 'treasury', 'roi', 'capital gain', 'rental income', 'investment',
    ],
  },
  {
    category: 'Refund',
    keywords: ['refund', 'cashback', 'reversal', 'reimburse', 'reimbursement', 'chargeback', 'return'],
  },
  {
    category: 'Gift',
    keywords: ['gift', 'birthday', 'bonus', 'tip', 'allowance', 'dash', 'prize', 'reward'],
  },
];

function scoreMatch(text: string, rules: { category: string; keywords: string[] }[]): string | null {
  const normalized = text.toLowerCase().trim();
  if (normalized.length < 2) return null;

  let bestCategory: string | null = null;
  let bestScore = 0;

  for (const rule of rules) {
    for (const kw of rule.keywords) {
      const idx = normalized.indexOf(kw);
      if (idx === -1) continue;

      // Prefer whole-word matches and longer specific keywords
      const before = idx === 0 ? ' ' : normalized[idx - 1];
      const after = idx + kw.length >= normalized.length ? ' ' : normalized[idx + kw.length];
      const isWholeWord = !/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after);
      const score = kw.length + (isWholeWord ? 10 : 0);

      if (score > bestScore) {
        bestScore = score;
        bestCategory = rule.category;
      }
    }
  }

  return bestCategory;
}

export function suggestCategoryFromDescription(
  description: string,
  kind: 'expense' | 'income',
): string | null {
  return scoreMatch(description, kind === 'income' ? INCOME_RULES : EXPENSE_RULES);
}

import type { BusinessCategoryId } from '../types/business';

export interface CategoryDefinition {
  id: BusinessCategoryId;
  label: string;
  shortLabel: string;
  markerColor: string;
  badgeClass: string;
  googlePlaceTypes: string[];
  keywords: string[];
}

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'all',
    label: 'All Places',
    shortLabel: 'All',
    markerColor: '#0d9488',
    badgeClass:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/80',
    googlePlaceTypes: [
      'restaurant',
      'cafe',
      'supermarket',
      'grocery_store',
      'electronics_store',
      'cell_phone_store',
      'pharmacy',
      'shopping_mall',
      'hospital',
      'school',
      'university',
      'train_station',
      'hindu_temple',
      'bank',
    ],
    keywords: ['everything', 'all', 'places', 'businesses', 'shops and services', 'nearby places'],
  },
  {
    id: 'restaurant',
    label: 'Restaurants',
    shortLabel: 'Restaurants',
    markerColor: '#ea580c',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    googlePlaceTypes: ['restaurant', 'fast_food_restaurant', 'meal_takeaway'],
    keywords: [
      'restaurant',
      'restaurants',
      'food',
      'dining',
      'eat',
      'dinner',
      'lunch',
      'breakfast',
      'hotel',
      'hotels',
      'biryani',
      'fast food',
      'eatery',
      'eateries',
      'mess',
      'dhaba',
    ],
  },
  {
    id: 'cafe',
    label: 'Cafes & Bakeries',
    shortLabel: 'Cafes',
    markerColor: '#b45309',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    googlePlaceTypes: ['cafe', 'coffee_shop', 'bakery'],
    keywords: ['cafe', 'cafes', 'coffee', 'tea', 'bakery', 'bakeries', 'juice', 'snack', 'snacks'],
  },
  {
    id: 'grocery',
    label: 'Grocery Stores',
    shortLabel: 'Grocery',
    markerColor: '#16a34a',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    googlePlaceTypes: ['supermarket', 'grocery_store', 'convenience_store'],
    keywords: [
      'grocery',
      'groceries',
      'grocery shop',
      'grocery shops',
      'grocery store',
      'grocery stores',
      'supermarket',
      'supermarkets',
      'kirana',
      'provisions',
      'vegetables',
      'mart',
      'convenience store',
    ],
  },
  {
    id: 'mobile',
    label: 'Mobile & Electronics',
    shortLabel: 'Mobile',
    markerColor: '#0284c7',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    googlePlaceTypes: ['cell_phone_store', 'electronics_store'],
    keywords: [
      'mobile',
      'mobiles',
      'mobile shop',
      'mobile shops',
      'mobile store',
      'phone',
      'phones',
      'smartphone',
      'cell phone',
      'electronics',
      'electronic',
      'gadget',
      'laptop',
      'computer',
      'repair',
    ],
  },
  {
    id: 'pharmacy',
    label: 'Pharmacies',
    shortLabel: 'Pharmacy',
    markerColor: '#dc2626',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    googlePlaceTypes: ['pharmacy', 'drugstore'],
    keywords: [
      'pharmacy',
      'pharmacies',
      'medical',
      'medicals',
      'medical shop',
      'medicine',
      'medicines',
      'chemist',
      'drugstore',
      'apollo',
    ],
  },
  {
    id: 'mall',
    label: 'Shopping Malls',
    shortLabel: 'Malls',
    markerColor: '#9333ea',
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
    googlePlaceTypes: ['shopping_mall', 'department_store'],
    keywords: [
      'mall',
      'malls',
      'shopping mall',
      'shopping malls',
      'shopping center',
      'shopping centre',
      'department store',
      'plaza',
      'complex',
    ],
  },
  {
    id: 'hospital',
    label: 'Hospitals',
    shortLabel: 'Hospitals',
    markerColor: '#e11d48',
    badgeClass:
      'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
    googlePlaceTypes: ['hospital', 'doctor'],
    keywords: [
      'hospital',
      'hospitals',
      'clinic',
      'clinics',
      'doctor',
      'doctors',
      'emergency',
      'nursing home',
      'health center',
      'healthcare',
    ],
  },
  {
    id: 'school',
    label: 'Schools',
    shortLabel: 'Schools',
    markerColor: '#0d9488',
    badgeClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
    googlePlaceTypes: ['school', 'primary_school', 'secondary_school'],
    keywords: [
      'school',
      'schools',
      'high school',
      'primary school',
      'secondary school',
      'matriculation',
      'cbse',
      'academy',
    ],
  },
  {
    id: 'college',
    label: 'Colleges',
    shortLabel: 'Colleges',
    markerColor: '#2563eb',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    googlePlaceTypes: ['university'],
    keywords: [
      'college',
      'colleges',
      'university',
      'universities',
      'institute',
      'polytechnic',
      'engineering college',
      'arts college',
      'campus',
    ],
  },
  {
    id: 'railway',
    label: 'Railway Stations',
    shortLabel: 'Railway Stations',
    markerColor: '#0f766e',
    badgeClass:
      'bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
    googlePlaceTypes: ['train_station', 'transit_station'],
    keywords: [
      'railway',
      'railway station',
      'railway stations',
      'train',
      'train station',
      'train stations',
      'junction',
      'metro station',
      'rail',
    ],
  },
  {
    id: 'airport',
    label: 'Airports',
    shortLabel: 'Airports',
    markerColor: '#0369a1',
    badgeClass:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
    googlePlaceTypes: ['airport', 'international_airport'],
    keywords: ['airport', 'airports', 'airfield', 'domestic terminal', 'international airport'],
  },
  {
    id: 'temple',
    label: 'Temples',
    shortLabel: 'Temples',
    markerColor: '#d97706',
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
    googlePlaceTypes: ['hindu_temple'],
    keywords: ['temple', 'temples', 'kovil', 'koil', 'shrine', 'mandir', 'amman', 'murugan', 'shiva'],
  },
  {
    id: 'other',
    label: 'Other Services',
    shortLabel: 'Services',
    markerColor: '#475569',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    googlePlaceTypes: [
      'bank',
      'atm',
      'gas_station',
      'clothing_store',
      'book_store',
      'hair_salon',
    ],
    keywords: [
      'bank',
      'atm',
      'fuel',
      'petrol',
      'gas station',
      'salon',
      'barber',
      'hairdresser',
      'clothes',
      'clothing',
      'apparel',
      'bookstore',
      'bookshop',
      'books',
      'hardware',
      'service',
      'services',
      'shop',
      'shops',
      'store',
      'stores',
    ],
  },
];

export const CATEGORY_MAP: Record<BusinessCategoryId, CategoryDefinition> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BusinessCategoryId, CategoryDefinition>,
);

export function getCategoryDef(id: BusinessCategoryId): CategoryDefinition {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.other;
}

export type PackageId = 'basic' | 'premium' | 'advance';

export interface SolarPackage {
  id: PackageId;
  name: string;
  ratePerKw: number;
  cleaningsPerYear: number;
  durationMonths: number;
  summary: string;
  featured?: boolean;
  includes: string[];
  footnote?: string;
}

export const SOLAR_PACKAGES: SolarPackage[] = [
  {
    id: 'basic',
    name: 'Basic',
    ratePerKw: 999,
    cleaningsPerYear: 6,
    durationMonths: 12,
    summary: 'Normal dust cleaning for routine output maintenance.',
    includes: [
      '6 scheduled cleanings over 12 months',
      'Soft nylon brush & deionized water dust wash',
      'Panel surface rinse without abrasive chemicals',
      'Before & after visit photo log',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    ratePerKw: 1100,
    cleaningsPerYear: 6,
    durationMonths: 12,
    summary: 'Chemical wash for dust & bird droppings + inverter, ACDB, DCDB cleaning.',
    featured: true,
    includes: [
      '6 scheduled cleanings over 12 months',
      'pH-neutral chemical wash for stubborn dust & bird droppings',
      'Inverter exterior & cooling vent dusting',
      'ACDB & DCDB enclosure interior/exterior cleaning',
    ],
  },
  {
    id: 'advance',
    name: 'Advance',
    ratePerKw: 1499,
    cleaningsPerYear: 8,
    durationMonths: 12,
    summary: 'Deep cleaning + structure nut-bolt check + fault repair + 4 free service visits.',
    includes: [
      '8 deep cleanings over 12 months (chemical & soft wash)',
      'Complete mounting structure nut-bolt torque check',
      'Inverter, ACDB, DCDB cleaning & fault diagnosis',
      '4 free emergency service visits included',
    ],
    footnote: 'Spare parts (MC4 connectors, fuses, cables) billed extra if required.',
  },
];

export const PACKAGE_MAP: Record<PackageId, SolarPackage> = {
  basic: SOLAR_PACKAGES[0],
  premium: SOLAR_PACKAGES[1],
  advance: SOLAR_PACKAGES[2],
};

export interface CustomerReview {
  id: string;
  customerName: string;
  location: string;
  plantSizeKw: number;
  packageUsed: string;
  rating: number;
  outcomeMetric: string;
  quote: string;
}

export const CUSTOMER_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    customerName: 'Rajesh Sharma',
    location: 'Vaishali Nagar, Jaipur',
    plantSizeKw: 5,
    packageUsed: 'Premium Plan',
    rating: 5.0,
    outcomeMetric: '+24% daily kWh output recovered',
    quote:
      'Pigeon droppings and summer dust dropped our 5 kW generation from 22 units to 16 units a day. One chemical wash plus ACDB dusting brought it right back to 21.8 units.',
  },
  {
    id: 'rev-2',
    customerName: 'Sunita Deshmukh',
    location: 'Kothrud, Pune',
    plantSizeKw: 8,
    packageUsed: 'Advance Plan',
    rating: 5.0,
    outcomeMetric: 'Zero inverter trips across monsoon',
    quote:
      'During the first visit they spotted two loose mid-clamps and an oxidized DC isolator lug. Tightening the structure bolts and cleaning the DCDB saved us from a costly breakdown.',
  },
  {
    id: 'rev-3',
    customerName: 'Anil Patel',
    location: 'Bopal, Ahmedabad',
    plantSizeKw: 10,
    packageUsed: 'Basic Plan',
    rating: 4.9,
    outcomeMetric: '₹2,800/mo extra grid export credit',
    quote:
      'Hard borewell water was leaving white salt marks when we washed panels ourselves. Their deionized soft-brush team keeps all 20 panels spotless every two months.',
  },
];

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export const PARTNER_CHECKLISTS: Record<PackageId, string[]> = {
  basic: [
    'Soft nylon brush & deionized water dust wash completed',
    'All panel frames & glass edges rinsed streak-free',
    'Visual panel inspection for cracks or shading recorded',
  ],
  premium: [
    'pH-neutral chemical wash for dust & bird droppings completed',
    'Inverter exterior & cooling vents dusted',
    'ACDB & DCDB enclosures cleaned & checked',
  ],
  advance: [
    'Deep chemical & soft-brush panel cleaning completed',
    'Mounting structure nut-bolt torque check completed',
    'Inverter, ACDB, DCDB cleaning & fault check completed',
    'MC4 connectors & earthing continuity inspected',
  ],
};

export function formatPaymentStatus(status: string): string {
  if (status === 'verified') return 'Payment Verified';
  if (status === 'rejected') return 'UTR Rejected';
  return 'Pending Verification';
}

export function formatServiceStatus(status: string): string {
  if (status === 'assigned') return 'Partner Assigned';
  if (status === 'en_route') return 'Partner En Route';
  if (status === 'in_progress') return 'Cleaning In Progress';
  if (status === 'completed') return 'Visit Completed';
  return 'Pending Assignment';
}


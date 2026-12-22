import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  BedStatus,
  BillingStatus,
  PaymentMode,
  Prisma,
  PrismaClient,
  Profession,
  ResidentStatus,
  RoomStatus,
  SharingType,
  StaffStatus,
} from '@prisma/client';
import {
  dateKeyInTimeZone,
  dateOnlyKey,
} from '../src/common/time/property-date.js';
import { indianMobileSchema } from '../src/modules/identity/api/dto/auth.dto.js';
import {
  createOrganizationWithOwner,
  generateOrganizationSlug,
} from '../src/modules/organizations/application/organization-bootstrap.js';

type MatchedUser = {
  userId?: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
};

type SourceOwnerDetails = {
  ownerId: string;
  name: string | null;
  nameSource: string | null;
  phone: string | null;
  phoneSource: string | null;
  allAssociatedPhones?: string[];
  email: string | null;
  altPhone: string | null;
  isActive: boolean | null;
  userRecordExists: boolean;
  matchedUsersByPhone?: MatchedUser[];
};

type SourceFloor = {
  floorId: string;
  floorNumber: number;
  name: string;
};

type SourceRoom = {
  roomId: string;
  floorId: string;
  roomNumber: string;
  shareType?: string | null;
  totalBeds: number;
  rentPerBed: number;
  amenities?: string[];
  notes?: string | null;
  floorLabel?: string | null;
};

type SourceBed = {
  bedId: string;
  roomId: string;
  bedLabel: string;
  status: string;
  currentTenantId: string | null;
  rentOverride: number | null;
  remarks?: string | null;
};

type SourceTenant = {
  tenantId: string;
  roomId: string | null;
  bedId: string | null;
  name: string;
  phone: string;
  email?: string | null;
  profession?: string | null;
  status: string;
  joinDate: string;
  actualLeaveDate?: string | null;
  expectedLeaveDate?: string | null;
  billingDate?: number | null;
  monthlyRent: number;
  securityDeposit?: number | null;
  noticePeriodDays?: number | null;
  lockInPeriodMonths?: number | null;
  lockInEndDate?: string | null;
  notes?: string | null;
  emergencyContact?: {
    name?: string | null;
    phone?: string | null;
    relationship?: string | null;
  } | null;
};

type SourceExpense = {
  _id: string;
  expenseId?: string;
  category: string;
  description?: string | null;
  amount: number;
  expenseDate: string;
  paymentMethod: string;
  vendor?: string | null;
  staffName?: string | null;
  notes?: string | null;
  referenceNumber?: string | null;
  receiptUrl?: string | null;
  createdAt: string;
  updatedAt: string;
};

type SourcePaymentHistory = {
  amount: number;
  paidAt: string;
  method: string;
  reference?: string | null;
  notes?: string | null;
};

type SourceRentRecord = {
  rentRecordId: string;
  tenantId: string;
  billingMonth: number;
  billingYear: number;
  billingPeriodStart?: string | null;
  billingPeriodEnd?: string | null;
  dueDate: string;
  rentAmount: number;
  lateFee: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  status: 'pending' | 'partial' | 'paid';
  invoiceUrl?: string | null;
  invoiceNumber?: string | null;
  lateFeeApplied?: boolean;
  paymentHistory?: SourcePaymentHistory[];
  createdAt: string;
  updatedAt: string;
};

type SourceAgreement = {
  tenantId: string;
  documentUrl?: string | null;
  status?: string | null;
};

type SourceStaff = {
  staffId: string;
  name: string;
  phone: string;
  email?: string | null;
  role: string;
  joiningDate?: string | null;
  leavingDate?: string | null;
  salary?: number | null;
  status: string;
};

type SourceProperty = {
  propertyId: string;
  ownerId: string;
  existsInPGCollection?: boolean;
  existsInPropertyCollection?: boolean;
  sourceStatus?: string;
  propertyDetails?: {
    name?: string | null;
    title?: string | null;
    propertyType?: string | null;
    description?: string | null;
    city?: string | null;
    area?: string | null;
    address?: string | null;
    fullAddress?: string | null;
    state?: string | null;
    postalCode?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
    gender?: string | null;
    amenities?: string[];
    facilities?: string[];
    pgDetails?: { gender?: string | null };
    rentSettings?: { dueDayOfMonth?: number | null };
  };
  floors?: SourceFloor[];
  rooms?: SourceRoom[];
  beds?: SourceBed[];
  tenants?: SourceTenant[];
  expenses?: SourceExpense[];
  otherRelatedDetails?: {
    rentRecords?: SourceRentRecord[];
    agreements?: SourceAgreement[];
    staff?: SourceStaff[];
  };
};

type SourceOwnerEntry = {
  ownerDetails: SourceOwnerDetails;
  properties: SourceProperty[];
};

type OwnerGroup = {
  phone: string;
  entries: SourceOwnerEntry[];
  activeProperties: SourceProperty[];
  skippedDeletedProperties: SourceProperty[];
};

type OwnerReport = {
  phone: string;
  action: 'CREATE_USER' | 'UPDATE_EXISTING';
  userName: string;
  propsCreated: number;
  propsUpdated: number;
  roomsCreated: number;
  bedsCreated: number;
  residentsCreated: number;
  residentsUpdated: number;
  expensesCreated: number;
  billsCreated: number;
  paymentsCreated: number;
  staffCreated: number;
  warnings: string[];
};

const root = fileURLToPath(new URL('..', import.meta.url));
const IMPORT_ACTION = 'organization.import_data_json';

const EXPENSE_CATEGORY_MAP: Record<string, string> = {
  cleaning: 'Cleaning',
  electricity: 'Electricity Bill',
  housekeeping: 'Cleaning',
  internet: 'Internet & WiFi',
  maintenance: 'Maintenance',
  other: 'Other',
  rent: 'Rent',
  salary: 'Salary',
  security: 'Security',
  water: 'Water',
};

const STAFF_DESIGNATION_MAP: Record<string, string> = {
  cleaner: 'Cleaner',
  cook: 'Cook',
  electrician: 'Electrician',
  guard: 'Guard',
  manager: 'Manager',
  plumber: 'Plumber',
  security: 'Guard',
  warden: 'Warden',
};

const PAYMENT_MODE_MAP: Record<string, PaymentMode> = {
  bank_transfer: 'BANK_TRANSFER',
  cash: 'CASH',
  cheque: 'CHEQUE',
  other: 'OTHER',
  upi: 'UPI',
};

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const CITY_STATE_FALLBACK: Record<string, string> = {
  chennai: 'Tamil Nadu',
  hyderabad: 'Telangana',
  jaipur: 'Rajasthan',
  kolhapur: 'Maharashtra',
  kolkata: 'West Bengal',
  mumbai: 'Maharashtra',
  'navi mumbai': 'Maharashtra',
  pune: 'Maharashtra',
};

function requireData(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function normPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const parsed = indianMobileSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function normName(raw: string | null | undefined): string {
  return (raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function splitName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  requireData(parts.length > 0, 'Missing name');
  const [firstName, ...rest] = parts;
  return {
    firstName: firstName!,
    lastName: rest.length ? rest.join(' ') : undefined,
  };
}

function paise(rupees: number): number {
  const value = Math.round(rupees * 100);
  requireData(
    Number.isFinite(rupees) && value >= 0 && value <= 2_147_483_647,
    `Invalid rupee amount: ${rupees}`,
  );
  return value;
}

function dateOnly(raw: string | Date): Date {
  const d = typeof raw === 'string' ? new Date(raw) : raw;
  requireData(Number.isFinite(d.valueOf()), `Invalid date: ${raw}`);
  return new Date(dateOnlyKey(d));
}

function deterministicUuid(seed: string): string {
  const hex = createHash('sha256').update(seed).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function extractPincode(
  ...sources: Array<string | null | undefined>
): string {
  for (const s of sources) {
    if (!s) continue;
    const exact = s.trim();
    if (/^[1-9]\d{5}$/.test(exact)) return exact;
    const match = s.match(/\b([1-9]\d{5})\b/);
    if (match?.[1]) return match[1];
  }
  return '';
}

function extractState(
  explicitState: string | null | undefined,
  city: string,
  ...addresses: Array<string | null | undefined>
): string {
  if (explicitState?.trim()) return explicitState.trim();
  for (const addr of addresses) {
    if (!addr) continue;
    const found = INDIAN_STATES.find((st) =>
      new RegExp(`\\b${st}\\b`, 'i').test(addr),
    );
    if (found) return found;
  }
  return CITY_STATE_FALLBACK[city.trim().toLowerCase()] ?? 'Maharashtra';
}

function computeLockInEnd(
  joiningDate: Date,
  explicitLockInEnd: string | null | undefined,
  lockInPeriodMonths: number | null | undefined,
): Date | undefined {
  if (explicitLockInEnd) return dateOnly(explicitLockInEnd);
  if (lockInPeriodMonths && lockInPeriodMonths > 0) {
    const d = new Date(joiningDate);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + lockInPeriodMonths + 1, 0);
    d.setUTCDate(Math.min(joiningDate.getUTCDate(), d.getUTCDate()));
    return d;
  }
  return undefined;
}

function mapProfession(raw: string | null | undefined): Profession {
  const upper = (raw ?? 'OTHER').toUpperCase();
  if (
    upper === 'STUDENT' ||
    upper === 'WORKING_PROFESSIONAL' ||
    upper === 'SELF_EMPLOYED'
  ) {
    return upper;
  }
  return 'OTHER';
}

function mapResidentStatus(raw: string): ResidentStatus {
  switch (raw) {
    case 'active':
      return 'ACTIVE';
    case 'vacated':
      return 'MOVED_OUT';
    case 'pending':
      return 'PENDING_MOVE_IN';
    case 'notice':
      return 'NOTICE_PERIOD';
    case 'inactive':
      return 'ARCHIVED';
    default:
      throw new Error(`Unsupported tenant status: ${raw}`);
  }
}

function mapSharingType(bedCount: number): SharingType {
  const values = Object.values(SharingType);
  const type = values[bedCount - 1];
  requireData(type, `Unsupported bed count for SharingType: ${bedCount}`);
  return type;
}

function mapRoomGender(raw: string | null | undefined): 'MALE' | 'FEMALE' | 'UNISEX' {
  if (raw === 'male') return 'MALE';
  if (raw === 'female') return 'FEMALE';
  return 'UNISEX';
}

function matchPropertyName(pgName: string, jsonName: string, ownerPhone: string): boolean {
  const a = normName(pgName);
  const b = normName(jsonName);
  if (a === b) return true;
  if (
    ownerPhone === '9156698330' &&
    a.includes('durga venkat') &&
    b.includes('durga venkat')
  ) {
    return true;
  }
  return false;
}

function matchRoomNumber(pgRoomNumber: string, jsonRoomNumber: string): boolean {
  const a = normName(pgRoomNumber);
  const b = normName(jsonRoomNumber);
  if (a === b) return true;
  const baseB = normName(jsonRoomNumber.split(',')[0]);
  return Boolean(baseB) && a === baseB;
}

function matchBedNumber(pgBedNumber: string, jsonBedLabel: string): boolean {
  const a = normName(pgBedNumber);
  const b = normName(jsonBedLabel);
  return a === b || a === `bed${b}`;
}

function groupOwners(entries: SourceOwnerEntry[]): OwnerGroup[] {
  const byPhone = new Map<string, SourceOwnerEntry[]>();
  for (const entry of entries) {
    const phone = normPhone(entry.ownerDetails.phone);
    requireData(
      phone,
      `Invalid ownerDetails.phone for ownerId ${entry.ownerDetails.ownerId}: ${entry.ownerDetails.phone}`,
    );
    const list = byPhone.get(phone) ?? [];
    list.push(entry);
    byPhone.set(phone, list);
  }

  const groups: OwnerGroup[] = [];
  for (const [phone, groupEntries] of byPhone) {
    // Sort richer/registered owner entries first (e.g. GV Rathnam #5 before #13)
    const sorted = [...groupEntries].sort((a, b) => {
      const score = (e: SourceOwnerEntry) =>
        (e.ownerDetails.userRecordExists ? 1000 : 0) +
        (e.ownerDetails.email ? 500 : 0) +
        e.properties.reduce(
          (s, p) =>
            s + (p.tenants?.length ?? 0) * 10 + (p.rooms?.length ?? 0),
          0,
        );
      return score(b) - score(a);
    });
    const allProps = sorted.flatMap((e) => e.properties);
    const activeProperties = allProps.filter(
      (p) =>
        p.sourceStatus !== 'deleted_from_pg_collection' &&
        p.existsInPGCollection !== false,
    );
    const skippedDeletedProperties = allProps.filter(
      (p) =>
        p.sourceStatus === 'deleted_from_pg_collection' ||
        p.existsInPGCollection === false,
    );
    if (activeProperties.length === 0) continue;
    groups.push({
      phone,
      entries: sorted,
      activeProperties,
      skippedDeletedProperties,
    });
  }
  return groups;
}

async function processOwnerGroup(
  tx: Prisma.TransactionClient,
  group: OwnerGroup,
  today: string,
  apply: boolean,
): Promise<OwnerReport> {
  const { phone, entries, activeProperties } = group;
  const primaryDetails = entries[0]!.ownerDetails;
  const firstPropTitle =
    activeProperties[0]?.propertyDetails?.title?.trim() ||
    activeProperties[0]?.propertyDetails?.name?.trim() ||
    `Owner ${phone.slice(-4)}`;

  const rawOwnerName =
    entries.map((e) => e.ownerDetails.name?.trim()).find(Boolean) ||
    firstPropTitle;
  const { firstName, lastName } = splitName(rawOwnerName);

  const matchedEmailForPhone = entries
    .flatMap((e) => e.ownerDetails.matchedUsersByPhone ?? [])
    .find((m) => normPhone(m.phone) === phone && m.email?.trim())
    ?.email?.trim()
    .toLowerCase();
  const candidateEmail =
    entries
      .map((e) => e.ownerDetails.email?.trim().toLowerCase())
      .find(Boolean) ??
    matchedEmailForPhone ??
    null;

  const existingUser = await tx.user.findUnique({
    where: { mobile: phone },
    include: {
      memberships: {
        where: { isActive: true },
        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        include: { organization: true },
      },
    },
  });

  const report: OwnerReport = {
    phone,
    action: existingUser ? 'UPDATE_EXISTING' : 'CREATE_USER',
    userName: existingUser
      ? [existingUser.firstName, existingUser.lastName].filter(Boolean).join(' ')
      : rawOwnerName,
    propsCreated: 0,
    propsUpdated: 0,
    roomsCreated: 0,
    bedsCreated: 0,
    residentsCreated: 0,
    residentsUpdated: 0,
    expensesCreated: 0,
    billsCreated: 0,
    paymentsCreated: 0,
    staffCreated: 0,
    warnings: group.skippedDeletedProperties.map(
      (p) =>
        `Skipped deleted property '${p.propertyDetails?.title ?? p.propertyId}' (${p.sourceStatus})`,
    ),
  };

  let userId: string;
  let organizationId: string;
  let ownerDisplayName: string;
  let ownerEmail: string | null;

  if (!existingUser) {
    let emailToSet: string | null = null;
    if (candidateEmail) {
      const emailTaken = await tx.user.findUnique({
        where: { email: candidateEmail },
        select: { id: true },
      });
      if (!emailTaken) {
        emailToSet = candidateEmail;
      } else {
        report.warnings.push(
          `Email ${candidateEmail} already used by another user; created user with email=null`,
        );
      }
    }

    userId = randomUUID();
    ownerDisplayName = rawOwnerName;
    ownerEmail = emailToSet;

    if (apply) {
      const createdUser = await tx.user.create({
        data: {
          id: userId,
          mobile: phone,
          email: emailToSet,
          firstName,
          lastName,
          mobileVerified: true,
          emailVerified: false,
          isActive: primaryDetails.isActive ?? true,
          passwordHash: null,
        },
      });
      const orgName = `${firstName}'s Properties`;
      const slug = `${generateOrganizationSlug(orgName).slice(0, 36)}-${createdUser.id.slice(0, 8)}`;
      const org = await createOrganizationWithOwner(tx, {
        userId: createdUser.id,
        name: orgName,
        slug,
      });
      organizationId = org.id;
    } else {
      organizationId = randomUUID();
    }
  } else {
    userId = existingUser.id;
    ownerDisplayName = [existingUser.firstName, existingUser.lastName]
      .filter(Boolean)
      .join(' ');
    ownerEmail = existingUser.email;

    if (!existingUser.email && candidateEmail) {
      const emailTaken = await tx.user.findUnique({
        where: { email: candidateEmail },
        select: { id: true },
      });
      if (!emailTaken) {
        ownerEmail = candidateEmail;
        if (apply) {
          await tx.user.update({
            where: { id: userId },
            data: { email: candidateEmail },
          });
        }
      }
    }

    const ownerMembership =
      existingUser.memberships.find((m) => m.role === 'OWNER') ??
      existingUser.memberships[0];
    if (ownerMembership) {
      organizationId = ownerMembership.organizationId;
    } else {
      organizationId = randomUUID();
      if (apply) {
        const orgName = `${existingUser.firstName}'s Properties`;
        const slug = `${generateOrganizationSlug(orgName).slice(0, 36)}-${existingUser.id.slice(0, 8)}`;
        const org = await createOrganizationWithOwner(tx, {
          userId: existingUser.id,
          name: orgName,
          slug,
        });
        organizationId = org.id;
      }
    }
  }

  // Load existing org state when updating an existing user/org
  const existingOrgProperties = existingUser
    ? await tx.property.findMany({
        where: { organizationId },
        include: {
          rooms: { include: { beds: true } },
          residents: true,
          expenses: true,
          staff: true,
        },
      })
    : [];

  // Load org categories and designations (covers both existing orgs and newly bootstrapped orgs)
  const existingCategories =
    existingUser || apply
      ? await tx.expenseCategory.findMany({
          where: { organizationId },
          select: { id: true, name: true, isActive: true },
        })
      : [];
  const categoryByName = new Map(
    existingCategories.map((c) => [c.name.toLowerCase(), c]),
  );

  const existingDesignations =
    existingUser || apply
      ? await tx.staffDesignation.findMany({
          where: { organizationId },
          select: { id: true, name: true, isActive: true },
        })
      : [];
  const designationByName = new Map(
    existingDesignations.map((d) => [d.name.toLowerCase(), d]),
  );

  // Track in-batch properties so merged entries (e.g. GV Rathnam #5 + #13) share the created/matched property
  const trackedProperties = [...existingOrgProperties];

  for (const jp of activeProperties) {
    const pd = jp.propertyDetails ?? {};
    const propName = (pd.title ?? pd.name ?? '').trim();
    requireData(propName, `Missing property title for ${jp.propertyId}`);

    const city = pd.city?.trim() || 'Pune';
    const state = extractState(pd.state, city, pd.fullAddress, pd.address);
    const pincode = extractPincode(pd.postalCode, pd.fullAddress, pd.address);
    const addressLine1 =
      pd.address?.trim() || pd.fullAddress?.trim() || city;
    const fullAddr = pd.fullAddress?.trim();
    const areaVal =
      pd.area?.trim() && pd.area.trim().toLowerCase() !== 'area'
        ? pd.area.trim()
        : undefined;
    const addressLine2 =
      fullAddr && fullAddr !== addressLine1 ? fullAddr : areaVal;
    const contactPhone = normPhone(pd.contactPhone) ?? phone;
    const contactEmail =
      pd.contactEmail?.trim().toLowerCase() ||
      (ownerEmail && !ownerEmail.endsWith('.invalid') ? ownerEmail : undefined);
    const amenities = [
      ...new Set([...(pd.amenities ?? []), ...(pd.facilities ?? [])]),
    ];
    const totalFloors = jp.floors?.length ? jp.floors.length : undefined;
    const rawDueDay = pd.rentSettings?.dueDayOfMonth;
    const rentDueDay =
      rawDueDay && rawDueDay >= 1 && rawDueDay <= 28 ? rawDueDay : 1;
    const description = pd.description?.trim() || undefined;
    const gender = mapRoomGender(pd.gender ?? pd.pgDetails?.gender);

    let pgProp = trackedProperties.find((p) =>
      matchPropertyName(p.name, propName, phone),
    );

    if (!pgProp) {
      const propId = randomUUID();
      if (apply) {
        await tx.property.create({
          data: {
            id: propId,
            organizationId,
            name: propName,
            type: 'PG',
            status: 'ACTIVE',
            addressLine1,
            addressLine2,
            city,
            state,
            pincode,
            country: 'IN',
            ownerName: ownerDisplayName,
            contactPhone,
            contactEmail,
            rentDueDay,
            description,
            amenities,
            totalFloors,
          },
        });
      }
      pgProp = {
        id: propId,
        organizationId,
        name: propName,
        type: 'PG',
        status: 'ACTIVE',
        addressLine1,
        addressLine2: addressLine2 ?? null,
        city,
        state,
        pincode,
        country: 'IN',
        ownerName: ownerDisplayName,
        contactPhone,
        contactEmail: contactEmail ?? null,
        timezone: 'Asia/Kolkata',
        rentDueDay,
        description: description ?? null,
        amenities,
        totalFloors: totalFloors ?? null,
        images: [],
        coverImage: null,
        gender: 'CO_ED',
        rules: null,
        foodSettings: null,
        listingConfig: null,
        listingSlug: null,
        isListedPublicly: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        rooms: [],
        residents: [],
        expenses: [],
        staff: [],
      };
      trackedProperties.push(pgProp);
      report.propsCreated++;
    } else {
      // Fill ONLY missing/empty fields on existing property; never overwrite non-empty values
      const patch: Prisma.PropertyUpdateInput = {};
      if (!pgProp.pincode && pincode) {
        patch.pincode = pincode;
        pgProp.pincode = pincode;
      }
      if (!pgProp.addressLine2 && addressLine2) {
        patch.addressLine2 = addressLine2;
        pgProp.addressLine2 = addressLine2;
      }
      if (!pgProp.contactEmail && contactEmail) {
        patch.contactEmail = contactEmail;
        pgProp.contactEmail = contactEmail;
      }
      if (!pgProp.description && description) {
        patch.description = description;
        pgProp.description = description;
      }
      if (!pgProp.totalFloors && totalFloors) {
        patch.totalFloors = totalFloors;
        pgProp.totalFloors = totalFloors;
      }
      if (pgProp.amenities.length === 0 && amenities.length > 0) {
        patch.amenities = amenities;
        pgProp.amenities = amenities;
      }
      if (Object.keys(patch).length > 0) {
        if (apply) {
          await tx.property.update({
            where: { id: pgProp.id },
            data: patch,
          });
        }
        report.propsUpdated++;
      }
    }

    const floorsById = new Map(
      (jp.floors ?? []).map((f) => [f.floorId, f]),
    );
    const bedsByRoomId = new Map<string, SourceBed[]>();
    for (const b of jp.beds ?? []) {
      const list = bedsByRoomId.get(b.roomId) ?? [];
      list.push(b);
      bedsByRoomId.set(b.roomId, list);
    }

    // Active/notice/pending resident bed claims from JSON
    const tenants = jp.tenants ?? [];
    const activeBedClaim = new Map<string, SourceTenant>();
    for (const t of tenants) {
      if (
        (t.status === 'active' ||
          t.status === 'notice' ||
          t.status === 'pending') &&
        t.bedId
      ) {
        activeBedClaim.set(t.bedId, t);
      }
    }

    const roomMap = new Map<string, (typeof pgProp.rooms)[number]>();
    const bedMap = new Map<
      string,
      (typeof pgProp.rooms)[number]['beds'][number]
    >();

    for (const jr of jp.rooms ?? []) {
      const floorObj = floorsById.get(jr.floorId);
      const floorName =
        floorObj?.name?.trim() || jr.floorLabel?.trim() || '0';
      const sourceBeds = bedsByRoomId.get(jr.roomId) ?? [];
      const sharingType = mapSharingType(sourceBeds.length || jr.totalBeds);

      let pgRoom = pgProp.rooms.find((r) =>
        matchRoomNumber(r.roomNumber, jr.roomNumber),
      );

      if (!pgRoom) {
        const roomId = randomUUID();
        const bedRecords: (typeof pgProp.rooms)[number]['beds'] = [];
        let occupiedCount = 0;

        for (const jb of sourceBeds) {
          const bedId = randomUUID();
          const claim = activeBedClaim.get(jb.bedId);
          let bedStatus: BedStatus = 'AVAILABLE';
          if (claim) {
            bedStatus =
              claim.status === 'pending' ? 'RESERVED' : 'OCCUPIED';
          } else if (jb.status === 'maintenance') {
            bedStatus = 'UNDER_MAINTENANCE';
          }
          if (bedStatus === 'OCCUPIED' || bedStatus === 'RESERVED') {
            occupiedCount++;
          }
          const bedRec = {
            id: bedId,
            roomId,
            organizationId,
            bedNumber: jb.bedLabel,
            status: bedStatus,
            rentAmount:
              jb.rentOverride !== null && jb.rentOverride !== undefined
                ? paise(jb.rentOverride)
                : null,
            isDisabledForRent: false,
            remarks: jb.remarks ?? null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          bedRecords.push(bedRec);
          bedMap.set(jb.bedId, bedRec);
          report.bedsCreated++;
        }

        const roomStatus: RoomStatus =
          occupiedCount === sourceBeds.length && sourceBeds.length > 0
            ? 'OCCUPIED'
            : occupiedCount > 0
              ? 'PARTIALLY_OCCUPIED'
              : 'AVAILABLE';

        if (apply) {
          await tx.room.create({
            data: {
              id: roomId,
              propertyId: pgProp.id,
              organizationId,
              roomNumber: jr.roomNumber.trim(),
              floor: floorName,
              sharingType,
              rentAmount: paise(jr.rentPerBed),
              amenities: jr.amenities ?? [],
              description: jr.notes ?? undefined,
              status: roomStatus,
              gender,
              isPublished: false,
              isVerified: false,
            },
          });
          if (bedRecords.length) {
            await tx.bed.createMany({
              data: bedRecords.map((b) => ({
                id: b.id,
                roomId: b.roomId,
                organizationId: b.organizationId,
                bedNumber: b.bedNumber,
                status: b.status,
                rentAmount: b.rentAmount,
                isDisabledForRent: b.isDisabledForRent,
                remarks: b.remarks,
              })),
            });
          }
        }

        pgRoom = {
          id: roomId,
          propertyId: pgProp.id,
          organizationId,
          roomNumber: jr.roomNumber.trim(),
          floor: floorName,
          sharingType,
          rentAmount: paise(jr.rentPerBed),
          status: roomStatus,
          amenities: jr.amenities ?? [],
          description: jr.notes ?? null,
          availableFrom: null,
          unitType: 'Room',
          gender,
          remarks: null,
          lockInPeriod: 'No Lock-in',
          dailyStayMinPaise: null,
          dailyStayMaxPaise: null,
          areaSqft: null,
          isDisabledForRent: false,
          isPublished: false,
          images: [],
          isVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          beds: bedRecords,
        };
        pgProp.rooms.push(pgRoom);
        roomMap.set(jr.roomId, pgRoom);
        report.roomsCreated++;
      } else {
        roomMap.set(jr.roomId, pgRoom);
        // Match existing beds; add only missing beds
        for (const jb of sourceBeds) {
          let pgBed = pgRoom.beds.find((b) =>
            matchBedNumber(b.bedNumber, jb.bedLabel),
          );
          if (!pgBed) {
            const bedId = randomUUID();
            pgBed = {
              id: bedId,
              roomId: pgRoom.id,
              organizationId,
              bedNumber: jb.bedLabel,
              status: 'AVAILABLE',
              rentAmount:
                jb.rentOverride !== null && jb.rentOverride !== undefined
                  ? paise(jb.rentOverride)
                  : null,
              isDisabledForRent: false,
              remarks: jb.remarks ?? null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            if (apply) {
              await tx.bed.create({
                data: {
                  id: pgBed.id,
                  roomId: pgBed.roomId,
                  organizationId: pgBed.organizationId,
                  bedNumber: pgBed.bedNumber,
                  status: pgBed.status,
                  rentAmount: pgBed.rentAmount,
                  isDisabledForRent: pgBed.isDisabledForRent,
                  remarks: pgBed.remarks,
                },
              });
            }
            pgRoom.beds.push(pgBed);
            report.bedsCreated++;
          }
          bedMap.set(jb.bedId, pgBed);
        }
      }
    }

    // Agreements map (tenantId -> documentUrl)
    const agreementByTenant = new Map<string, string>();
    for (const agr of jp.otherRelatedDetails?.agreements ?? []) {
      if (agr.tenantId && agr.documentUrl?.trim()) {
        agreementByTenant.set(agr.tenantId, agr.documentUrl.trim());
      }
    }

    // Load active bed holders in this property to avoid partial unique index conflict
    const activeBedHolders = new Set(
      pgProp.residents
        .filter(
          (r) =>
            (r.status === 'ACTIVE' || r.status === 'NOTICE_PERIOD') && r.bedId,
        )
        .map((r) => r.bedId!),
    );

    const tenantToResidentId = new Map<string, string>();
    const claimedResidentIds = new Set<string>();

    for (const jt of tenants) {
      const mobile = normPhone(jt.phone);
      requireData(
        mobile,
        `Invalid tenant phone in ${propName}: ${jt.name} (${jt.phone})`,
      );
      const jtNormName = normName(jt.name);
      const jtFirst = normName(splitName(jt.name).firstName);
      const targetStatus = mapResidentStatus(jt.status);

      const unclaimed = pgProp.residents.filter(
        (r) => !claimedResidentIds.has(r.id),
      );
      let pgRes =
        unclaimed.find(
          (r) =>
            normPhone(r.mobile) === mobile &&
            normName([r.firstName, r.lastName].filter(Boolean).join(' ')) ===
              jtNormName &&
            r.status === targetStatus,
        ) ??
        unclaimed.find(
          (r) =>
            normPhone(r.mobile) === mobile &&
            normName([r.firstName, r.lastName].filter(Boolean).join(' ')) ===
              jtNormName,
        );
      if (!pgRes) {
        const mobileMatches = unclaimed.filter(
          (r) =>
            normPhone(r.mobile) === mobile &&
            normName(r.firstName) === jtFirst,
        );
        if (mobileMatches.length === 1) {
          pgRes = mobileMatches[0];
        }
      }

      const agreementUrl = agreementByTenant.get(jt.tenantId) ?? undefined;
      const emergencyContact = jt.emergencyContact
        ? [
            jt.emergencyContact.name?.trim(),
            jt.emergencyContact.phone?.trim(),
            jt.emergencyContact.relationship?.trim(),
          ]
            .filter(Boolean)
            .join(' - ') || undefined
        : undefined;
      const email = jt.email?.trim().toLowerCase() || undefined;
      const joiningDate = dateOnly(jt.joinDate);
      const lockInEndDate = computeLockInEnd(
        joiningDate,
        jt.lockInEndDate,
        jt.lockInPeriodMonths,
      );

      if (pgRes) {
        claimedResidentIds.add(pgRes.id);
        tenantToResidentId.set(jt.tenantId, pgRes.id);
        const patch: Prisma.ResidentUpdateInput = {};
        if (!pgRes.agreementUrl && agreementUrl) {
          patch.agreementUrl = agreementUrl;
          pgRes.agreementUrl = agreementUrl;
        }
        if (!pgRes.email && email) {
          patch.email = email;
          pgRes.email = email;
        }
        if (!pgRes.emergencyContact && emergencyContact) {
          patch.emergencyContact = emergencyContact;
          pgRes.emergencyContact = emergencyContact;
        }
        if (!pgRes.lockInEndDate && lockInEndDate) {
          patch.lockInEndDate = lockInEndDate;
          pgRes.lockInEndDate = lockInEndDate;
        }
        if (!pgRes.notes && jt.notes?.trim()) {
          patch.notes = jt.notes.trim();
          pgRes.notes = jt.notes.trim();
        }
        if (Object.keys(patch).length > 0) {
          if (apply) {
            await tx.resident.update({
              where: { id: pgRes.id },
              data: patch,
            });
          }
          report.residentsUpdated++;
        }
        continue;
      }

      // Create new Resident
      const status = mapResidentStatus(jt.status);
      const isHoldingBed =
        status === 'ACTIVE' ||
        status === 'NOTICE_PERIOD' ||
        status === 'PENDING_MOVE_IN';
      const mappedRoom = jt.roomId ? roomMap.get(jt.roomId) : undefined;
      let mappedBed = jt.bedId ? bedMap.get(jt.bedId) : undefined;

      if (isHoldingBed && mappedBed && activeBedHolders.has(mappedBed.id)) {
        report.warnings.push(
          `Bed conflict in ${propName}: bed ${mappedBed.bedNumber} already held; onboarding ${jt.name} without bed allocation`,
        );
        mappedBed = undefined;
      }

      const residentId = randomUUID();
      const nameParts = splitName(jt.name);
      const moveInDate = status === 'PENDING_MOVE_IN' ? undefined : joiningDate;
      const moveOutDate =
        status === 'MOVED_OUT' && jt.actualLeaveDate
          ? dateOnly(jt.actualLeaveDate)
          : undefined;
      const rentDueDay =
        jt.billingDate && jt.billingDate >= 1 && jt.billingDate <= 28
          ? jt.billingDate
          : pgProp.rentDueDay;
      const monthlyRent = paise(jt.monthlyRent);
      const securityDeposit = paise(jt.securityDeposit ?? 0);

      if (apply) {
        await tx.resident.create({
          data: {
            id: residentId,
            organizationId,
            propertyId: pgProp.id,
            roomId: isHoldingBed ? mappedRoom?.id : undefined,
            bedId: isHoldingBed ? mappedBed?.id : undefined,
            firstName: nameParts.firstName,
            lastName: nameParts.lastName,
            email,
            mobile,
            emergencyContact,
            agreementUrl,
            profession: mapProfession(jt.profession),
            status,
            monthlyRent,
            securityDeposit,
            joiningDate,
            moveInDate,
            moveOutDate,
            expectedVacatingDate: jt.expectedLeaveDate
              ? dateOnly(jt.expectedLeaveDate)
              : undefined,
            lockInEndDate,
            noticePeriodDays: jt.noticePeriodDays ?? undefined,
            rentDueDay,
            notes: jt.notes?.trim() || undefined,
            sendWhatsappReminder: false,
          },
        });

        if (mappedRoom) {
          await tx.occupancyRecord.create({
            data: {
              residentId,
              organizationId,
              propertyId: pgProp.id,
              roomId: mappedRoom.id,
              bedId: mappedBed?.id,
              monthlyRent,
              startDate: joiningDate,
              endDate: moveOutDate,
              reason: 'legacy_import',
            },
          });
        }

        // If resident added to an existing AVAILABLE bed, update bed & room status
        if (isHoldingBed && mappedBed && mappedBed.status === 'AVAILABLE') {
          const targetBedStatus: BedStatus =
            status === 'PENDING_MOVE_IN' ? 'RESERVED' : 'OCCUPIED';
          await tx.bed.update({
            where: { id: mappedBed.id },
            data: { status: targetBedStatus },
          });
          mappedBed.status = targetBedStatus;
          if (mappedRoom) {
            const held = mappedRoom.beds.filter(
              (b) => b.status === 'OCCUPIED' || b.status === 'RESERVED',
            ).length;
            const nextRoomStatus: RoomStatus =
              held === mappedRoom.beds.length && mappedRoom.beds.length > 0
                ? 'OCCUPIED'
                : held > 0
                  ? 'PARTIALLY_OCCUPIED'
                  : 'AVAILABLE';
            if (mappedRoom.status !== nextRoomStatus) {
              await tx.room.update({
                where: { id: mappedRoom.id },
                data: { status: nextRoomStatus },
              });
              mappedRoom.status = nextRoomStatus;
            }
          }
        }
      }

      if (
        (status === 'ACTIVE' || status === 'NOTICE_PERIOD') &&
        mappedBed
      ) {
        activeBedHolders.add(mappedBed.id);
      }

      pgProp.residents.push({
        id: residentId,
        organizationId,
        propertyId: pgProp.id,
        roomId: isHoldingBed ? (mappedRoom?.id ?? null) : null,
        bedId: isHoldingBed ? (mappedBed?.id ?? null) : null,
        firstName: nameParts.firstName,
        lastName: nameParts.lastName ?? null,
        email: email ?? null,
        mobile,
        whatsappNumber: null,
        alternatePhone: null,
        sendWhatsappReminder: false,
        emergencyContact: emergencyContact ?? null,
        permanentAddress: null,
        parentName: null,
        parentPhone: null,
        idProofUrl: null,
        agreementUrl: agreementUrl ?? null,
        profession: mapProfession(jt.profession),
        status,
        stayType: 'LONG_TERM',
        tenantType: 'OTHER',
        noticePeriodDays: jt.noticePeriodDays ?? null,
        agreementPeriodMonths: null,
        monthlyRent,
        rentalFrequencyMonths: 1,
        skipFirstRent: false,
        securityDeposit,
        joiningDate,
        moveInDate: moveInDate ?? null,
        moveOutDate: moveOutDate ?? null,
        expectedVacatingDate: jt.expectedLeaveDate
          ? dateOnly(jt.expectedLeaveDate)
          : null,
        lockInEndDate: lockInEndDate ?? null,
        rentDueDay,
        notes: jt.notes?.trim() || null,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      claimedResidentIds.add(residentId);
      tenantToResidentId.set(jt.tenantId, residentId);
      report.residentsCreated++;
    }

    // Expenses
    for (const je of jp.expenses ?? []) {
      const catName =
        EXPENSE_CATEGORY_MAP[je.category.toLowerCase()] ?? 'Other';
      let category = categoryByName.get(catName.toLowerCase());
      if (!category) {
        const catId = randomUUID();
        category = { id: catId, name: catName, isActive: true };
        categoryByName.set(catName.toLowerCase(), category);
        if (apply) {
          await tx.expenseCategory.create({
            data: { id: catId, organizationId, name: catName },
          });
        }
      }

      const amountPaise = paise(je.amount);
      const expenseDate = dateOnly(je.expenseDate);
      const paymentMode =
        PAYMENT_MODE_MAP[je.paymentMethod.toLowerCase()] ?? 'OTHER';
      const expId = deterministicUuid(`data-json:expense:${je._id}`);
      const expDesc = je.description?.trim() || null;

      // Match against existing PG expenses (avoid duplicating legacy-finance or manual expenses)
      const alreadyExists = pgProp.expenses.some(
        (pe) =>
          pe.id === expId ||
          (pe.amount === amountPaise &&
            dateOnlyKey(pe.expenseDate) === dateOnlyKey(expenseDate) &&
            pe.paymentMode === paymentMode &&
            (normName(pe.description) === normName(expDesc) ||
              !pe.description ||
              !expDesc)),
      );
      if (alreadyExists) continue;

      const notes =
        [
          je.notes?.trim(),
          je.referenceNumber?.trim()
            ? `Reference: ${je.referenceNumber.trim()}`
            : null,
        ]
          .filter(Boolean)
          .join('\n') || null;

      if (apply) {
        await tx.expense.create({
          data: {
            id: expId,
            organizationId,
            propertyId: pgProp.id,
            categoryId: category.id,
            amount: amountPaise,
            expenseDate,
            paymentMode,
            paidTo: je.vendor?.trim() || je.staffName?.trim() || null,
            description: expDesc,
            receiptUrl: je.receiptUrl?.trim() || null,
            notes,
            createdBy: userId,
            createdAt: new Date(je.createdAt),
            updatedAt: new Date(je.updatedAt),
          },
        });
      }
      pgProp.expenses.push({
        id: expId,
        organizationId,
        propertyId: pgProp.id,
        categoryId: category.id,
        amount: amountPaise,
        expenseDate,
        paymentMode,
        paidBy: null,
        paidTo: je.vendor?.trim() || je.staffName?.trim() || null,
        description: expDesc,
        receiptUrl: je.receiptUrl?.trim() || null,
        notes,
        createdBy: userId,
        createdAt: new Date(je.createdAt),
        updatedAt: new Date(je.updatedAt),
      });
      report.expensesCreated++;
    }

    // RentRecords (BillingRecord) + Payments + PaymentAllocations
    const rentRecords = jp.otherRelatedDetails?.rentRecords ?? [];
    const residentIdsInProp = [...new Set(tenantToResidentId.values())];
    const existingBills =
      existingUser && residentIdsInProp.length > 0
        ? await tx.billingRecord.findMany({
            where: {
              organizationId,
              residentId: { in: residentIdsInProp },
              type: 'RENT',
            },
          })
        : [];

    for (const rr of rentRecords) {
      const residentId = tenantToResidentId.get(rr.tenantId);
      if (!residentId) {
        report.warnings.push(
          `Skipped orphaned rentRecord ${rr.rentRecordId} in ${propName}: tenantId ${rr.tenantId} missing from tenants[]`,
        );
        continue;
      }

      const monthStr = `${rr.billingYear}-${String(rr.billingMonth).padStart(2, '0')}`;
      const alreadyBilled = existingBills.some(
        (b) =>
          b.residentId === residentId &&
          ((b.billingMonth === rr.billingMonth &&
            b.billingYear === rr.billingYear) ||
            (b.billingMonth === null &&
              b.billingYear === null &&
              b.description === 'Monthly Rent' &&
              dateOnlyKey(b.dueDate).startsWith(monthStr) &&
              b.amount === paise(rr.totalAmount))),
      );
      if (alreadyBilled) continue;

      const totalPaise = paise(rr.totalAmount);
      const paidPaise = paise(rr.paidAmount);
      const lateFeePaise = rr.lateFeeApplied ? paise(rr.lateFee) : 0;
      const discountPaise = paise(rr.discount);
      const dueDate = dateOnly(rr.dueDate);
      const dueKey = dateOnlyKey(dueDate);
      const periodStart = rr.billingPeriodStart
        ? dateOnly(rr.billingPeriodStart)
        : new Date(Date.UTC(rr.billingYear, rr.billingMonth - 1, 1));
      const periodEnd = rr.billingPeriodEnd
        ? dateOnly(rr.billingPeriodEnd)
        : new Date(Date.UTC(rr.billingYear, rr.billingMonth, 0));

      const billStatus: BillingStatus =
        rr.status === 'paid'
          ? 'PAID'
          : rr.status === 'partial'
            ? 'PARTIALLY_PAID'
            : dueKey < today
              ? 'OVERDUE'
              : 'DUE';

      const billId = deterministicUuid(`data-json:bill:${rr.rentRecordId}`);
      const billKey = `data-json:rent:${residentId}:${monthStr}`;

      if (apply) {
        await tx.billingRecord.create({
          data: {
            id: billId,
            organizationId,
            residentId,
            propertyId: pgProp.id,
            type: 'RENT',
            status: billStatus,
            description: rr.invoiceNumber
              ? `Rent for ${monthStr} (PG Online invoice ${rr.invoiceNumber})`
              : `Rent for ${monthStr}`,
            attachmentUrls: rr.invoiceUrl ? [rr.invoiceUrl] : [],
            amount: totalPaise,
            paidAmount: paidPaise,
            lateFeeAmount: lateFeePaise,
            discountAmount: discountPaise,
            billingMonth: rr.billingMonth,
            billingYear: rr.billingYear,
            dueDate,
            periodStart,
            periodEnd,
            idempotencyKey: billKey,
            createdAt: new Date(rr.createdAt),
            updatedAt: new Date(rr.updatedAt),
          },
        });
      }

      existingBills.push({
        id: billId,
        organizationId,
        residentId,
        propertyId: pgProp.id,
        type: 'RENT',
        status: billStatus,
        description: null,
        attachmentUrls: [],
        amount: totalPaise,
        paidAmount: paidPaise,
        lateFeeAmount: lateFeePaise,
        discountAmount: discountPaise,
        billingMonth: rr.billingMonth,
        billingYear: rr.billingYear,
        dueDate,
        periodStart,
        periodEnd,
        idempotencyKey: billKey,
        version: 1,
        createdAt: new Date(rr.createdAt),
        updatedAt: new Date(rr.updatedAt),
      });
      report.billsCreated++;

      let remainingDue = totalPaise;
      for (const [idx, ph] of (rr.paymentHistory ?? []).entries()) {
        const payPaise = paise(ph.amount);
        if (payPaise <= 0) continue;
        const payId = deterministicUuid(
          `data-json:payment:${rr.rentRecordId}:${idx + 1}`,
        );
        const payKey = `${billKey}:payment:${idx + 1}`;
        const collectionDay = dateKeyInTimeZone(
          new Date(ph.paidAt),
          'Asia/Kolkata',
        );
        const payMode =
          PAYMENT_MODE_MAP[ph.method.toLowerCase()] ?? 'OTHER';

        if (apply) {
          await tx.payment.create({
            data: {
              id: payId,
              organizationId,
              residentId,
              billingRecordId: billId,
              capturePropertyId: pgProp.id,
              amount: payPaise,
              mode: payMode,
              status: 'CONFIRMED',
              collectionDate: new Date(collectionDay),
              reference: ph.reference?.trim() || null,
              notes: ph.notes?.trim() || null,
              recordedBy: userId,
              idempotencyKey: payKey,
              createdAt: new Date(ph.paidAt),
              updatedAt: new Date(ph.paidAt),
            },
          });
          await tx.paymentAllocation.create({
            data: {
              paymentId: payId,
              billingRecordId: billId,
              amount: payPaise,
              dueBeforePayment: remainingDue,
            },
          });
        }
        remainingDue = Math.max(0, remainingDue - payPaise);
        report.paymentsCreated++;
      }
    }

    // Staff
    for (const js of jp.otherRelatedDetails?.staff ?? []) {
      const mobile = normPhone(js.phone);
      requireData(
        mobile,
        `Invalid staff phone in ${propName}: ${js.name} (${js.phone})`,
      );
      const staffName = js.name.trim();
      const alreadyStaff = pgProp.staff.some(
        (ps) =>
          normPhone(ps.mobile) === mobile &&
          normName([ps.firstName, ps.lastName].filter(Boolean).join(' ')) ===
            normName(staffName),
      );
      if (alreadyStaff) continue;

      const desigName =
        STAFF_DESIGNATION_MAP[js.role.toLowerCase()] ?? 'Manager';
      let desig = designationByName.get(desigName.toLowerCase());
      if (!desig) {
        const desigId = randomUUID();
        desig = { id: desigId, name: desigName, isActive: true };
        designationByName.set(desigName.toLowerCase(), desig);
        if (apply) {
          await tx.staffDesignation.create({
            data: { id: desigId, organizationId, name: desigName },
          });
        }
      }

      const staffParts = splitName(staffName);
      const staffStatus: StaffStatus =
        js.status === 'active'
          ? 'ACTIVE'
          : js.status === 'terminated'
            ? 'TERMINATED'
            : 'INACTIVE';
      const staffId = deterministicUuid(`data-json:staff:${js.staffId}`);
      const salaryPaise =
        js.salary && js.salary > 0 ? paise(js.salary) : null;

      if (apply) {
        await tx.staff.create({
          data: {
            id: staffId,
            organizationId,
            propertyId: pgProp.id,
            designationId: desig.id,
            firstName: staffParts.firstName,
            lastName: staffParts.lastName,
            mobile,
            email: js.email?.trim().toLowerCase() || null,
            status: staffStatus,
            salary: salaryPaise,
            joiningDate: js.joiningDate ? dateOnly(js.joiningDate) : null,
            exitDate: js.leavingDate ? dateOnly(js.leavingDate) : null,
          },
        });
      }
      pgProp.staff.push({
        id: staffId,
        organizationId,
        propertyId: pgProp.id,
        designationId: desig.id,
        firstName: staffParts.firstName,
        lastName: staffParts.lastName ?? null,
        mobile,
        email: js.email?.trim().toLowerCase() || null,
        status: staffStatus,
        salary: salaryPaise,
        joiningDate: js.joiningDate ? dateOnly(js.joiningDate) : null,
        exitDate: js.leavingDate ? dateOnly(js.leavingDate) : null,
        notes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      report.staffCreated++;
    }
  }

  const changed =
    report.propsCreated +
    report.propsUpdated +
    report.roomsCreated +
    report.bedsCreated +
    report.residentsCreated +
    report.residentsUpdated +
    report.expensesCreated +
    report.billsCreated +
    report.paymentsCreated +
    report.staffCreated;

  if (apply && (!existingUser || changed > 0)) {
    await tx.auditLog.create({
      data: {
        organizationId,
        userId,
        action: IMPORT_ACTION,
        entityType: 'Organization',
        entityId: organizationId,
        metadata: {
          phone,
          action: report.action,
          propsCreated: report.propsCreated,
          propsUpdated: report.propsUpdated,
          roomsCreated: report.roomsCreated,
          bedsCreated: report.bedsCreated,
          residentsCreated: report.residentsCreated,
          residentsUpdated: report.residentsUpdated,
          expensesCreated: report.expensesCreated,
          billsCreated: report.billsCreated,
          paymentsCreated: report.paymentsCreated,
          staffCreated: report.staffCreated,
        },
      },
    });
  }

  return report;
}

async function main() {
  const { values } = parseArgs({
    options: {
      file: { type: 'string', default: resolve(root, 'data.json') },
      apply: { type: 'boolean', default: false },
    },
  });

  requireData(
    process.env.DATABASE_URL,
    'Explicitly supply DATABASE_URL environment variable',
  );

  const raw = await readFile(resolve(values.file), 'utf8');
  const entries = JSON.parse(raw) as SourceOwnerEntry[];
  const groups = groupOwners(entries);

  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set('connection_limit', '1');
  const db = new PrismaClient({
    datasourceUrl: url.toString(),
    errorFormat: 'minimal',
  });

  const today = dateKeyInTimeZone(new Date(), 'Asia/Kolkata');
  const reports: OwnerReport[] = [];

  try {
    console.log(
      `${values.apply ? 'APPLYING' : 'DRY RUN'} for ${groups.length} active owner phone groups (from ${entries.length} source entries)...`,
    );

    for (const group of groups) {
      const report = await db.$transaction(
        async (tx) => {
          const [lock] = await tx.$queryRaw<
            { locked: boolean }[]
          >`SELECT pg_try_advisory_xact_lock(35178202499) AS locked`;
          requireData(lock?.locked, 'Another data.json import is running');
          return processOwnerGroup(tx, group, today, values.apply);
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: 60_000,
          maxWait: 15_000,
        },
      );
      reports.push(report);
    }

    console.table(
      reports.map((r) => ({
        phone: r.phone,
        action: r.action,
        userName: r.userName.slice(0, 24),
        propsNew: r.propsCreated,
        propsUpd: r.propsUpdated,
        roomsNew: r.roomsCreated,
        bedsNew: r.bedsCreated,
        resNew: r.residentsCreated,
        resUpd: r.residentsUpdated,
        expNew: r.expensesCreated,
        billsNew: r.billsCreated,
        paysNew: r.paymentsCreated,
        staffNew: r.staffCreated,
      })),
    );

    const warnings = reports.flatMap((r) =>
      r.warnings.map((w) => `[${r.phone} ${r.userName}] ${w}`),
    );
    if (warnings.length) {
      console.log('\nWarnings / Skipped items:');
      for (const w of warnings) console.log(`  - ${w}`);
    }

    const totals = reports.reduce(
      (acc, r) => ({
        newUsers: acc.newUsers + (r.action === 'CREATE_USER' ? 1 : 0),
        existingUsers:
          acc.existingUsers + (r.action === 'UPDATE_EXISTING' ? 1 : 0),
        propsCreated: acc.propsCreated + r.propsCreated,
        propsUpdated: acc.propsUpdated + r.propsUpdated,
        roomsCreated: acc.roomsCreated + r.roomsCreated,
        bedsCreated: acc.bedsCreated + r.bedsCreated,
        residentsCreated: acc.residentsCreated + r.residentsCreated,
        residentsUpdated: acc.residentsUpdated + r.residentsUpdated,
        expensesCreated: acc.expensesCreated + r.expensesCreated,
        billsCreated: acc.billsCreated + r.billsCreated,
        paymentsCreated: acc.paymentsCreated + r.paymentsCreated,
        staffCreated: acc.staffCreated + r.staffCreated,
      }),
      {
        newUsers: 0,
        existingUsers: 0,
        propsCreated: 0,
        propsUpdated: 0,
        roomsCreated: 0,
        bedsCreated: 0,
        residentsCreated: 0,
        residentsUpdated: 0,
        expensesCreated: 0,
        billsCreated: 0,
        paymentsCreated: 0,
        staffCreated: 0,
      },
    );
    console.log(
      `\n${values.apply ? 'APPLIED' : 'DRY-RUN'} TOTALS:`,
      JSON.stringify(totals),
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Prisma.PrismaClientKnownRequestError
      ? `Database error ${error.code}: ${error.message}`
      : error instanceof Error
        ? error.message
        : 'Import failed',
  );
  process.exitCode = 1;
});

export const AIRTABLE_TABLES = {
  party: 'Party',
  guest: 'Guest',
  event: 'Event',
  attendance: 'Attendance',
  childAttendance: 'ChildAttendance',
} as const;

const API_ORIGIN = 'https://api.airtable.com/v0';

export interface AirtableRecord<TFields> {
  id: string;
  createdTime: string;
  fields: TFields;
}

interface AirtableListResponse<TFields> {
  records: AirtableRecord<TFields>[];
  offset?: string;
}

export interface RsvpEventFields {
  id?: string;
  name?: string;
  day?: string;
  date?: string;
  time?: string;
  venue?: string;
  allowsChildren?: boolean;
  sortOrder?: number;
}

export interface RsvpEvent {
  airtableId: string;
  eventId: string;
  name: string;
  day: string;
  date: string;
  time: string;
  venue: string;
  allowsChildren: boolean;
  sortOrder: number;
}

export interface RsvpPartyFields {
  id?: string;
  displayName?: string;
  invitedEventIds?: string[];
  email?: string;
  editToken?: string;
  submitted?: boolean;
  submittedAt?: string;
  songRequests?: string;
  note?: string;
}

export interface RsvpGuestFields {
  id?: string;
  party?: string[];
  firstName?: string;
  lastName?: string;
  aliases?: string;
  dietaryTags?: string[];
  dietarySeverity?: string;
  dietaryNote?: string;
  isPlusOne?: boolean;
}

export interface RsvpAttendanceFields {
  id?: string;
  party?: string[];
  guest?: string[];
  event?: string[];
  attending?: boolean;
}

export interface RsvpChildAttendanceFields {
  party?: string[];
  event?: string[];
  count?: number;
}

export interface RsvpParty {
  airtableId: string;
  partyId: string;
  displayName: string;
  invitedEventRecordIds: string[];
  email: string;
  editToken: string;
  submitted: boolean;
  songRequests: string;
  note: string;
}

export interface RsvpGuest {
  airtableId: string;
  guestId: string;
  partyRecordId: string | null;
  firstName: string;
  lastName: string;
  aliases: string;
  dietaryTags: string[];
  dietarySeverity: string;
  dietaryNote: string;
  isPlusOne: boolean;
}

export interface RsvpAttendance {
  airtableId: string;
  partyRecordId: string | null;
  guestRecordId: string | null;
  eventRecordId: string | null;
  attending: boolean;
}

export interface RsvpChildAttendance {
  airtableId: string;
  partyRecordId: string | null;
  eventRecordId: string | null;
  count: number;
}

export class AirtableConfigError extends Error {
  constructor() {
    super('AIRTABLE_API_KEY and AIRTABLE_BASE_ID must be set for RSVP Airtable access.');
    this.name = 'AirtableConfigError';
  }
}

export class AirtableRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AirtableRequestError';
    this.status = status;
  }
}

function getEnv(name: 'AIRTABLE_API_KEY' | 'AIRTABLE_BASE_ID'): string | undefined {
  return import.meta.env[name] ?? process.env[name];
}

function normalizeBaseId(value: string): string {
  const match = value.match(/app[A-Za-z0-9]{14}/);
  if (!match) {
    throw new AirtableConfigError();
  }
  return match[0];
}

function normalizeEvent(record: AirtableRecord<RsvpEventFields>): RsvpEvent {
  const { fields } = record;

  return {
    airtableId: record.id,
    eventId: fields.id ?? record.id,
    name: fields.name ?? '',
    day: fields.day ?? '',
    date: fields.date ?? '',
    time: fields.time ?? '',
    venue: fields.venue ?? '',
    allowsChildren: Boolean(fields.allowsChildren),
    sortOrder: fields.sortOrder ?? 0,
  };
}

function normalizeParty(record: AirtableRecord<RsvpPartyFields>): RsvpParty {
  const { fields } = record;

  return {
    airtableId: record.id,
    partyId: fields.id ?? record.id,
    displayName: fields.displayName ?? '',
    invitedEventRecordIds: fields.invitedEventIds ?? [],
    email: fields.email ?? '',
    editToken: fields.editToken ?? '',
    submitted: Boolean(fields.submitted),
    songRequests: fields.songRequests ?? '',
    note: fields.note ?? '',
  };
}

function normalizeGuest(record: AirtableRecord<RsvpGuestFields>): RsvpGuest {
  const { fields } = record;

  return {
    airtableId: record.id,
    guestId: fields.id ?? record.id,
    partyRecordId: fields.party?.[0] ?? null,
    firstName: fields.firstName ?? '',
    lastName: fields.lastName ?? '',
    aliases: fields.aliases ?? '',
    dietaryTags: fields.dietaryTags ?? [],
    dietarySeverity: fields.dietarySeverity ?? 'none',
    dietaryNote: fields.dietaryNote ?? '',
    isPlusOne: Boolean(fields.isPlusOne),
  };
}

function normalizeAttendance(record: AirtableRecord<RsvpAttendanceFields>): RsvpAttendance {
  const { fields } = record;

  return {
    airtableId: record.id,
    partyRecordId: fields.party?.[0] ?? null,
    guestRecordId: fields.guest?.[0] ?? null,
    eventRecordId: fields.event?.[0] ?? null,
    attending: Boolean(fields.attending),
  };
}

function normalizeChildAttendance(
  record: AirtableRecord<RsvpChildAttendanceFields>,
): RsvpChildAttendance {
  const { fields } = record;

  return {
    airtableId: record.id,
    partyRecordId: fields.party?.[0] ?? null,
    eventRecordId: fields.event?.[0] ?? null,
    count: typeof fields.count === 'number' ? fields.count : 0,
  };
}

export class AirtableClient {
  private readonly apiKey: string;
  private readonly baseId: string;

  constructor(options?: { apiKey?: string; baseId?: string }) {
    const apiKey = options?.apiKey ?? getEnv('AIRTABLE_API_KEY');
    const baseId = options?.baseId ?? getEnv('AIRTABLE_BASE_ID');

    if (!apiKey || !baseId) {
      throw new AirtableConfigError();
    }

    this.apiKey = apiKey;
    this.baseId = normalizeBaseId(baseId);
  }

  async listRecords<TFields>(
    tableName: string,
    params?: URLSearchParams,
  ): Promise<AirtableListResponse<TFields>> {
    const url = new URL(
      `${API_ORIGIN}/${encodeURIComponent(this.baseId)}/${encodeURIComponent(tableName)}`,
    );

    params?.forEach((value, key) => {
      url.searchParams.append(key, value);
    });

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        body?.error?.message ??
        body?.error?.type ??
        `Airtable request failed with status ${response.status}.`;
      throw new AirtableRequestError(response.status, message);
    }

    return body as AirtableListResponse<TFields>;
  }

  async listAllRecords<TFields>(
    tableName: string,
    params?: URLSearchParams,
  ): Promise<AirtableRecord<TFields>[]> {
    const records: AirtableRecord<TFields>[] = [];
    let offset: string | undefined;

    do {
      const pageParams = new URLSearchParams(params);
      if (offset) {
        pageParams.set('offset', offset);
      }

      const response = await this.listRecords<TFields>(tableName, pageParams);
      records.push(...response.records);
      offset = response.offset;
    } while (offset);

    return records;
  }

  async listEvents(options?: { maxRecords?: number }): Promise<RsvpEvent[]> {
    const params = new URLSearchParams();
    params.set('sort[0][field]', 'sortOrder');
    params.set('sort[0][direction]', 'asc');

    if (options?.maxRecords) {
      params.set('maxRecords', String(options.maxRecords));
    }

    const response = await this.listRecords<RsvpEventFields>(AIRTABLE_TABLES.event, params);
    return response.records.map(normalizeEvent);
  }

  async listParties(): Promise<RsvpParty[]> {
    const records = await this.listAllRecords<RsvpPartyFields>(AIRTABLE_TABLES.party);
    return records.map(normalizeParty);
  }

  async listGuests(): Promise<RsvpGuest[]> {
    const records = await this.listAllRecords<RsvpGuestFields>(AIRTABLE_TABLES.guest);
    return records.map(normalizeGuest);
  }

  async getFirstEvent(): Promise<RsvpEvent | null> {
    const [event] = await this.listEvents({ maxRecords: 1 });
    return event ?? null;
  }

  async listAttendance(): Promise<RsvpAttendance[]> {
    const records = await this.listAllRecords<RsvpAttendanceFields>(AIRTABLE_TABLES.attendance);
    return records.map(normalizeAttendance);
  }

  async listChildAttendance(): Promise<RsvpChildAttendance[]> {
    const records = await this.listAllRecords<RsvpChildAttendanceFields>(
      AIRTABLE_TABLES.childAttendance,
    );
    return records.map(normalizeChildAttendance);
  }

  private async writeRequest<TFields>(
    tableName: string,
    method: 'POST' | 'PATCH',
    records: Array<{ id?: string; fields: TFields }>,
  ): Promise<void> {
    // Airtable caps batch writes at 10 records per request.
    for (let i = 0; i < records.length; i += 10) {
      const batch = records.slice(i, i + 10);
      const url = `${API_ORIGIN}/${encodeURIComponent(this.baseId)}/${encodeURIComponent(tableName)}`;
      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ records: batch, typecast: true }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new AirtableRequestError(
          response.status,
          body?.error?.message ?? body?.error?.type ?? `Airtable write failed (${response.status}).`,
        );
      }
    }
  }

  async createRecords<TFields>(
    tableName: string,
    records: Array<{ fields: TFields }>,
  ): Promise<void> {
    if (records.length === 0) return;
    await this.writeRequest(tableName, 'POST', records);
  }

  /** Create records and return them (with assigned ids) for follow-up links. */
  async createRecordsReturning<TFields>(
    tableName: string,
    records: Array<{ fields: TFields }>,
  ): Promise<AirtableRecord<TFields>[]> {
    const created: AirtableRecord<TFields>[] = [];
    for (let i = 0; i < records.length; i += 10) {
      const batch = records.slice(i, i + 10);
      const url = `${API_ORIGIN}/${encodeURIComponent(this.baseId)}/${encodeURIComponent(tableName)}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ records: batch, typecast: true }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new AirtableRequestError(
          response.status,
          body?.error?.message ?? body?.error?.type ?? `Airtable create failed (${response.status}).`,
        );
      }
      created.push(...((body?.records ?? []) as AirtableRecord<TFields>[]));
    }
    return created;
  }

  async updateRecords<TFields>(
    tableName: string,
    records: Array<{ id: string; fields: TFields }>,
  ): Promise<void> {
    if (records.length === 0) return;
    await this.writeRequest(tableName, 'PATCH', records);
  }

  async deleteRecords(tableName: string, ids: string[]): Promise<void> {
    if (ids.length === 0) return;

    for (let i = 0; i < ids.length; i += 10) {
      const batch = ids.slice(i, i + 10);
      const url = new URL(
        `${API_ORIGIN}/${encodeURIComponent(this.baseId)}/${encodeURIComponent(tableName)}`,
      );
      batch.forEach((id) => url.searchParams.append('records[]', id));

      const response = await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new AirtableRequestError(
          response.status,
          body?.error?.message ?? body?.error?.type ?? `Airtable delete failed (${response.status}).`,
        );
      }
    }
  }
}

export function createAirtableClient(options?: { apiKey?: string; baseId?: string }): AirtableClient {
  return new AirtableClient(options);
}

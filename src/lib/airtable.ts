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

  async getFirstEvent(): Promise<RsvpEvent | null> {
    const [event] = await this.listEvents({ maxRecords: 1 });
    return event ?? null;
  }
}

export function createAirtableClient(options?: { apiKey?: string; baseId?: string }): AirtableClient {
  return new AirtableClient(options);
}

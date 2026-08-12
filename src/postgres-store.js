import pg from "pg";

const { Pool } = pg;
const inquiryColumns = {
  firstName: "first_name",
  lastName: "last_name",
  county: "county",
  serviceInterest: "service_interest",
  source: "source",
  waiverStatus: "waiver_status",
  callbackPreference: "callback_preference",
  status: "status"
};

const inquiry = row => row && ({
  id: row.id, agencyId: row.agency_id, firstName: row.first_name, lastName: row.last_name,
  county: row.county, serviceInterest: row.service_interest, source: row.source,
  waiverStatus: row.waiver_status, callbackPreference: row.callback_preference,
  status: row.status, version: row.version, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString()
});

const auditEvent = row => ({ id: row.id, agencyId: row.agency_id, actor: row.actor_subject, action: row.action, resourceType: row.resource_type, resourceId: row.resource_id, metadata: row.metadata, occurredAt: row.occurred_at.toISOString() });

export class PostgresStore {
  constructor(pool) { this.pool = pool; }

  static fromConnectionString(connectionString, options = {}) {
    if (!connectionString) throw new Error("DATABASE_URL is required");
    return new PostgresStore(new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000, ...options }));
  }

  async #tenant(agencyId, operation) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.agency_id', $1, true)", [agencyId]);
      const result = await operation(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
  }

  async createInquiry(agencyId, input, actor) {
    return this.#tenant(agencyId, async client => {
      const values = [agencyId, input.firstName, input.lastName, input.county, input.serviceInterest, input.source, input.waiverStatus ?? null, input.callbackPreference ?? null, input.status ?? "new"];
      const result = await client.query(`INSERT INTO inquiries (agency_id, first_name, last_name, county, service_interest, source, waiver_status, callback_preference, status)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, values);
      const created = inquiry(result.rows[0]);
      await this.#audit(client, agencyId, actor, "inquiry.created", "inquiry", created.id, { fields: Object.keys(input).sort() });
      return created;
    });
  }

  async listInquiries(agencyId, { status, limit = 50, cursor } = {}) {
    return this.#tenant(agencyId, async client => {
      const result = await client.query(`SELECT * FROM inquiries WHERE agency_id = $1 AND ($2::text IS NULL OR status = $2)
        AND ($3::uuid IS NULL OR id > $3) ORDER BY id LIMIT $4`, [agencyId, status ?? null, cursor ?? null, limit + 1]);
      const rows = result.rows.map(inquiry); const items = rows.slice(0, limit);
      return { items, nextCursor: rows.length > limit ? items.at(-1).id : null };
    });
  }

  async getInquiry(agencyId, id) {
    return this.#tenant(agencyId, async client => inquiry((await client.query("SELECT * FROM inquiries WHERE agency_id = $1 AND id = $2", [agencyId, id])).rows[0]) || null);
  }

  async updateInquiry(agencyId, id, expectedVersion, patch, actor) {
    return this.#tenant(agencyId, async client => {
      const entries = Object.entries(patch).filter(([key]) => inquiryColumns[key]);
      if (!entries.length) throw Object.assign(new Error("at least one supported field is required"), { status: 422 });
      const values = entries.map(([, value]) => value);
      const sets = entries.map(([key], index) => `${inquiryColumns[key]} = $${index + 1}`);
      values.push(agencyId, id, expectedVersion);
      const result = await client.query(`UPDATE inquiries SET ${sets.join(", ")}, version = version + 1, updated_at = now()
        WHERE agency_id = $${values.length - 2} AND id = $${values.length - 1} AND version = $${values.length} RETURNING *`, values);
      if (!result.rows[0]) {
        const exists = await client.query("SELECT version FROM inquiries WHERE agency_id = $1 AND id = $2", [agencyId, id]);
        if (exists.rows[0]) throw Object.assign(new Error("version conflict"), { status: 409 });
        return null;
      }
      const updated = inquiry(result.rows[0]);
      await this.#audit(client, agencyId, actor, "inquiry.updated", "inquiry", id, { fields: entries.map(([key]) => key).sort() });
      return updated;
    });
  }

  async #audit(client, agencyId, actor, action, resourceType, resourceId, metadata) {
    await client.query(`INSERT INTO audit_events (agency_id, actor_subject, action, resource_type, resource_id, metadata)
      VALUES ($1,$2,$3,$4,$5,$6::jsonb)`, [agencyId, actor, action, resourceType, resourceId, JSON.stringify(metadata)]);
  }

  async audit(agencyId, actor, action, resourceType, resourceId, metadata = {}) {
    return this.#tenant(agencyId, client => this.#audit(client, agencyId, actor, action, resourceType, resourceId, metadata));
  }

  async listAudit(agencyId, limit = 100) {
    return this.#tenant(agencyId, async client => (await client.query(`SELECT * FROM audit_events WHERE agency_id = $1 ORDER BY occurred_at DESC LIMIT $2`, [agencyId, limit])).rows.map(auditEvent));
  }

  async close() { await this.pool.end(); }
}

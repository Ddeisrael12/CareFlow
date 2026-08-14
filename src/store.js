import { randomUUID } from "node:crypto";

export class MemoryStore {
  #inquiries = new Map();
  #audit = [];

  createInquiry(agencyId, input, actor, now = new Date()) {
    const inquiry = { id: randomUUID(), agencyId, version: 1, status: "new", createdAt: now.toISOString(), updatedAt: now.toISOString(), ...input };
    this.#inquiries.set(inquiry.id, inquiry);
    this.audit(agencyId, actor, "inquiry.created", "inquiry", inquiry.id, { fields: Object.keys(input).sort() }, now);
    return structuredClone(inquiry);
  }

  listInquiries(agencyId, { status, limit = 50, cursor } = {}) {
    const rows = [...this.#inquiries.values()].filter(x => x.agencyId === agencyId && (!status || x.status === status)).sort((a, b) => a.id.localeCompare(b.id));
    const start = cursor ? Math.max(0, rows.findIndex(x => x.id === cursor) + 1) : 0;
    const page = rows.slice(start, start + limit);
    return { items: structuredClone(page), nextCursor: rows[start + limit]?.id ?? null };
  }

  getInquiry(agencyId, id) {
    const value = this.#inquiries.get(id);
    return value?.agencyId === agencyId ? structuredClone(value) : null;
  }

  updateInquiry(agencyId, id, expectedVersion, patch, actor, now = new Date()) {
    const current = this.#inquiries.get(id);
    if (!current || current.agencyId !== agencyId) return null;
    if (current.version !== expectedVersion) throw Object.assign(new Error("version conflict"), { status: 409 });
    const updated = { ...current, ...patch, id, agencyId, version: current.version + 1, updatedAt: now.toISOString() };
    this.#inquiries.set(id, updated);
    this.audit(agencyId, actor, "inquiry.updated", "inquiry", id, { fields: Object.keys(patch).sort() }, now);
    return structuredClone(updated);
  }

  audit(agencyId, actor, action, resourceType, resourceId, metadata = {}, now = new Date()) {
    this.#audit.push({ id: randomUUID(), agencyId, actor, action, resourceType, resourceId, metadata, occurredAt: now.toISOString() });
  }

  listAudit(agencyId, limit = 100) {
    return structuredClone(this.#audit.filter(x => x.agencyId === agencyId).slice(-limit).reverse());
  }
}

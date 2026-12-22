import { IAuditLogPayload } from 'shared/interfaces';

export class AuditLogEvent {
  constructor(public readonly payload: IAuditLogPayload) {}
}

/**
 * Центры.
 */
import { db } from '../core/db.js';
import { auth } from '../core/rbac.js';

export function getCenters() {
  auth();
  return db.centers.map(function (c) { return { id: c.id, name: c.name, address: c.address }; });
}

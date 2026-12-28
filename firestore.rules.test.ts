import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Firestore Security Rules & Blueprint Invariants', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

  it('uses rules_version 2 and starts with global default-deny catch-all', () => {
    expect(rules).toContain("rules_version = '2';");
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('covers every Firestore collection defined in firebase-blueprint.json', () => {
    const paths = Object.keys(blueprint.firestore || {});
    expect(paths.length).toBeGreaterThanOrEqual(6);
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('match /gardenState/{docId}');
    expect(rules).toContain('match /beds/{bedId}');
    expect(rules).toContain('match /tasks/{taskId}');
    expect(rules).toContain('match /journal/{entryId}');
    expect(rules).toContain('match /customPlants/{plantId}');
    expect(rules).toContain('match /growingCycles/{cycleId}');
    expect(rules).toContain('match /journalPhotos/{entryId}');
    expect(rules).toContain('match /subscription/{docId}');
    expect(rules).toContain('match /clinicUsage/{monthKey}');
    expect(rules).toContain('match /sharedGardens/{shareId}');
  });

  it('enforces email_verified, strict hasOnly allowlists, request.time timestamps, and owner-only PII isolation', () => {
    expect(rules).toContain('request.auth.token.email_verified == true');
    expect(rules).toContain('allow list: if false;');
    expect(rules).toContain('resource.data.ownerId == request.auth.uid');
    expect(rules).toContain('incoming().createdAt == request.time');
    expect(rules).toContain('incoming().updatedAt == request.time');
    expect(rules).toContain('incoming().diff(existing()).affectedKeys().hasOnly(');
    expect(rules).toContain('existsAfter(/databases/$(database)/documents/users/$(userId))');
    expect(rules).not.toMatch(/allow read:\s*if\s+isSignedIn\(\)/);
    expect(rules).not.toMatch(/allow list:\s*if\s+isSignedIn\(\)/);
  });

  it('enforces server-only subscription writes, monotonic clinicUsage increments, and denies clinicUsage deletion', () => {
    expect(rules).toContain("docId == 'active'");
    expect(rules).toContain('allow create, update, delete: if false;');
    expect(rules).toContain('match /billingOrders/{orderId}');
    expect(rules).toContain('match /aiQuotas/{quotaId}');
    expect(rules).toContain('isValidCloudClinicUsageDoc(incoming(), userId, monthKey)');
    expect(rules).toContain('incoming().usedCount >= existing().usedCount + 1');
    expect(rules).toContain('allow delete: if false;');
  });

  it('keeps string maxLength limits synchronized between blueprint and security rules', () => {
    expect(blueprint.entities.GardenBedDoc.properties.name.maxLength).toBe(120);
    expect(rules).toContain('data.name.size() <= 120');
    expect(blueprint.entities.GardenTaskDoc.properties.title.maxLength).toBe(200);
    expect(rules).toContain('data.title.size() <= 200');
    expect(blueprint.entities.JournalEntryDoc.properties.title.maxLength).toBe(200);
    expect(rules).toContain('data.date.size() <= 32');
    expect(blueprint.entities.JournalPhotoDoc.properties.photoData.maxLength).toBe(260000);
    expect(rules).toContain('data.photoData.size() <= 260000');
    expect(blueprint.entities.SharedGardenDoc.properties.shareId.minLength).toBe(16);
    expect(rules).toContain('id.size() >= 16 && id.size() <= 64');
    expect(blueprint.entities.SharedGardenDoc.properties.familyNote.maxLength).toBe(400);
    expect(rules).toContain('data.familyNote.size() <= 400');
    expect(rules).toContain('data.includeCareChecklist is bool');
    expect(rules).toContain("'includeHealthLog'");
    expect(rules).toContain('data.allowPlanCopy is bool');
    expect(rules).toContain('data.snapshot.careTasks.size() <= 40');
    expect(rules).toContain("data.snapshot.keys().hasAll(['yardWidthM', 'yardLengthM', 'beds'])");
    expect(rules).toContain('data.snapshot.beds is list');
    expect(rules).toContain('data.snapshot.beds.size() <= 200');
    expect(rules).toContain('data.snapshot.beds[0] is map');
    expect(rules).toContain('data.snapshot.yardWidthM is number');
    expect(rules).toContain("data.email.matches('^[^\\\\s@]+@[^\\\\s@]+\\\\.[^\\\\s@]+$')");
    expect(rules).toContain("allow get: if isOwner(userId) && isValidId(userId) && docId == 'core';");
    expect(rules).toContain("allow delete: if isVerifiedOwner(userId) && isValidId(userId) && docId == 'core';");
    expect(blueprint.firestore['/billingOrders/{orderId}']).toBeDefined();
    expect(blueprint.firestore['/aiQuotas/{quotaId}']).toBeDefined();
    expect(blueprint.entities.CloudClinicUsageDoc.properties.usedCount.maximum).toBe(30);
    expect(rules).toContain('data.usedCount <= 30');
    expect(blueprint.entities.GrowingCycleDoc.properties.plantName.maxLength).toBe(120);
    expect(rules).toContain('isValidGrowingCycleDoc(incoming(), userId, cycleId)');
    expect(rules).toContain('data.plantName.size() <= 120');
  });
});

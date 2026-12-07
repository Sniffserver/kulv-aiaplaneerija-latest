// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { PlantDiagnosisServiceError } from '../plantDiagnosisService.ts';
import type { PlantDiagnosisResult } from '../../types/plantDiagnosis.ts';

const VALID_BASE64 = Buffer.from('fake-compressed-jpeg-bytes-for-route-validation-test-0123456789abcdef').toString('base64');

const MOCK_RESULT: PlantDiagnosisResult = {
  status: 'diagnosed',
  conditionName: 'Lehetäid',
  scientificName: 'Aphidoidea',
  category: 'pest',
  severity: 'moderate',
  confidence: 'high',
  summary: 'Noortel võrsetel on näha lehetäide kolooniat.',
  observedSigns: ['Väikesed rohelised putukad võrse tipus'],
  differentialCauses: ['Karilane'],
  organicTreatments: [
    {
      title: 'Rohelise seebi lahus',
      instructions: 'Pritsi õhtul 1–2% rohelise seebi lahusega lehtede alakülgi.',
      timing: 'Täna õhtul'
    }
  ],
  preventionAndRotationNote: 'Meelita ligi lepatriinusid tilli ja saialille kasvatamisega.',
  analyzedAt: '2026-07-01T12:00:00.000Z'
};

describe('POST /api/diagnose-plant Express Endpoint', () => {
  it('rejects unsupported MIME types (e.g. image/svg+xml) and invalid payloads with HTTP 400', async () => {
    const diagnosePlant = vi.fn();
    const app = createApp({ diagnosePlant });

    const resSvg = await request(app).post('/api/diagnose-plant').send({
      imageBase64: VALID_BASE64,
      mimeType: 'image/svg+xml',
      language: 'en'
    });
    expect(resSvg.status).toBe(400);
    expect(resSvg.body.code).toBe('INVALID_INPUT');
    expect(diagnosePlant).not.toHaveBeenCalled();

    const resShort = await request(app).post('/api/diagnose-plant').send({
      imageBase64: 'abc',
      mimeType: 'image/jpeg',
      language: 'et'
    });
    expect(resShort.status).toBe(400);
    expect(resShort.body.code).toBe('INVALID_INPUT');
  });

  it('returns structured diagnosis JSON with Cache-Control: no-store for valid payloads', async () => {
    const diagnosePlant = vi.fn().mockResolvedValue(MOCK_RESULT);
    const app = createApp({ diagnosePlant });

    const res = await request(app).post('/api/diagnose-plant').send({
      imageBase64: VALID_BASE64,
      mimeType: 'image/jpeg',
      language: 'et',
      plantName: 'Till',
      bedName: 'Ürdipeenar',
      bedEnvironment: 'open_bed',
      symptomsNote: 'Kleepuvad lehed'
    });

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.conditionName).toBe('Lehetäid');
    expect(diagnosePlant).toHaveBeenCalledTimes(1);
  });

  it('propagates service configuration errors (503 API_KEY_MISSING) cleanly without fake data', async () => {
    const diagnosePlant = vi
      .fn()
      .mockRejectedValue(new PlantDiagnosisServiceError('Missing GEMINI_API_KEY', 503, 'API_KEY_MISSING'));
    const app = createApp({ diagnosePlant });

    const res = await request(app).post('/api/diagnose-plant').send({
      imageBase64: VALID_BASE64,
      mimeType: 'image/webp',
      language: 'en'
    });

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('API_KEY_MISSING');
    expect(res.body.error).toContain('GEMINI_API_KEY');
  });
});

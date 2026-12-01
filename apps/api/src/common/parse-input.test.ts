import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { AppHttpError } from './errors.js';
import { parseInput } from './parse-input.js';

describe('parseInput', () => {
  it('returns parsed data when input satisfies the schema', () => {
    const schema = z.strictObject({
      limit: z.coerce.number().int().min(1).max(60),
      inStock: z.stringbool().optional(),
    });

    assert.deepEqual(parseInput(schema, { limit: '12', inStock: '1' }), {
      limit: 12,
      inStock: true,
    });
  });

  it('throws 400 AppHttpError with flattenError summary and dev pretty print on failure', () => {
    const schema = z.strictObject({
      email: z.email(),
      secretToken: z.string().min(8),
    });

    assert.throws(
      () => parseInput(schema, { email: 'bad', secretToken: '123' }, { schemaName: 'TestSchema' }),
      (err: unknown) => {
        assert.ok(err instanceof AppHttpError);
        assert.equal(err.statusCode, 400);
        assert.equal(err.code, 'VALIDATION_ERROR');
        assert.equal(err.message, 'Validation failed');
        assert.equal(err.details?.length, 2);
        assert.equal(err.validation?.schema, 'TestSchema');
        assert.ok(err.validation?.fieldErrors.email);
        assert.ok(err.validation?.fieldErrors.secretToken);
        // Never leak raw input values into internalMessage or details
        assert.equal(err.internalMessage?.includes('123'), false);
        assert.equal(err.internalMessage?.includes('email'), true);
        return true;
      },
    );
  });
});

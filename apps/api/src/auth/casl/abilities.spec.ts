import { describe, expect, it } from 'vitest';
import { defineAbilitiesFor } from '@scoutbook/types';

describe('defineAbilitiesFor (RFC 0019)', () => {
  it('PO can create Feature, manage Raci, advance — not DocsSync/Project (RFC 0046)', () => {
    const ability = defineAbilitiesFor('PO');
    expect(ability.can('create', 'Feature')).toBe(true);
    expect(ability.can('advance', 'Feature')).toBe(true);
    expect(ability.can('update', 'Feature')).toBe(true);
    expect(ability.can('manage', 'Raci')).toBe(true);
    expect(ability.can('manage', 'DocsSync')).toBe(false);
    expect(ability.can('manage', 'Project')).toBe(false);
    expect(ability.can('accept', 'RfcCheck')).toBe(true);
    expect(ability.can('manage', 'FeatureRelation')).toBe(true);
    expect(ability.can('manage', 'TestInventory')).toBe(true);
  });

  it('ADMIN manages Project, DocsSync, User, and AccessPolicy (RFC 0046/0047)', () => {
    const ability = defineAbilitiesFor('ADMIN');
    expect(ability.can('manage', 'Project')).toBe(true);
    expect(ability.can('manage', 'DocsSync')).toBe(true);
    expect(ability.can('manage', 'User')).toBe(true);
    expect(ability.can('manage', 'AccessPolicy')).toBe(true);
    expect(ability.can('create', 'Feature')).toBe(false);
  });

  it('non-ADMIN cannot manage AccessPolicy (RFC 0047)', () => {
    for (const role of ['PO', 'DEVELOPER', 'QA'] as const) {
      expect(defineAbilitiesFor(role).can('manage', 'AccessPolicy')).toBe(
        false,
      );
    }
  });

  it('PM can advance and manage Raci but not create Feature or DocsSync', () => {
    const ability = defineAbilitiesFor('PM');
    expect(ability.can('create', 'Feature')).toBe(false);
    expect(ability.can('advance', 'Feature')).toBe(true);
    expect(ability.can('update', 'Feature')).toBe(true);
    expect(ability.can('manage', 'Raci')).toBe(true);
    expect(ability.can('manage', 'DocsSync')).toBe(false);
    expect(ability.can('accept', 'RfcDocument')).toBe(true);
  });

  it('Developer and QA can read Raci but not manage', () => {
    for (const role of ['DEVELOPER', 'QA'] as const) {
      const ability = defineAbilitiesFor(role);
      expect(ability.can('read', 'Raci')).toBe(true);
      expect(ability.can('manage', 'Raci')).toBe(false);
      expect(ability.can('advance', 'Feature')).toBe(false);
      expect(ability.can('create', 'Feature')).toBe(false);
      expect(ability.can('update', 'ScoutingEntry')).toBe(true);
      expect(ability.can('update', 'RfcCheck')).toBe(true);
      expect(ability.can('accept', 'RfcCheck')).toBe(false);
      expect(ability.can('manage', 'TestInventory')).toBe(false);
      expect(ability.can('manage', 'AiConnection')).toBe(true);
    }
  });

  it('DESIGNER matches Developer/QA (no advance, no manage Raci)', () => {
    const ability = defineAbilitiesFor('DESIGNER');
    expect(ability.can('read', 'Raci')).toBe(true);
    expect(ability.can('manage', 'Raci')).toBe(false);
    expect(ability.can('advance', 'Feature')).toBe(false);
    expect(ability.can('create', 'Feature')).toBe(false);
    expect(ability.can('manage', 'DocsSync')).toBe(false);
    expect(ability.can('update', 'ScoutingEntry')).toBe(true);
    expect(ability.can('accept', 'RfcCheck')).toBe(false);
  });

  it('TECH_LEAD matches PM (advance + manage Raci, no create Feature/DocsSync)', () => {
    const ability = defineAbilitiesFor('TECH_LEAD');
    expect(ability.can('create', 'Feature')).toBe(false);
    expect(ability.can('advance', 'Feature')).toBe(true);
    expect(ability.can('update', 'Feature')).toBe(true);
    expect(ability.can('manage', 'Raci')).toBe(true);
    expect(ability.can('manage', 'DocsSync')).toBe(false);
    expect(ability.can('accept', 'RfcDocument')).toBe(true);
    expect(ability.can('manage', 'FeatureRelation')).toBe(true);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { getOwnerGender } from './ownerGender';

test('classifies female Spanish and international names as female', () => {
  assert.equal(getOwnerGender('Ana'), 'female');
  assert.equal(getOwnerGender('Belen'), 'female');
  assert.equal(getOwnerGender('Maria Angeles Guillem'), 'female');
  assert.equal(getOwnerGender('ERIKA'), 'female');
  assert.equal(getOwnerGender('MªCarmen'), 'female');
  assert.equal(getOwnerGender('Nicole'), 'female');
  assert.equal(getOwnerGender('Fernanda Pérez Guillermo'), 'female');
});

test('classifies male Spanish and international names as male', () => {
  assert.equal(getOwnerGender('David'), 'male');
  assert.equal(getOwnerGender('Carlos A'), 'male');
  assert.equal(getOwnerGender('José'), 'male');
  assert.equal(getOwnerGender('carles'), 'male');
  assert.equal(getOwnerGender('MIGUEL'), 'male');
  assert.equal(getOwnerGender('Álvaro Mais'), 'male');
  assert.equal(getOwnerGender('Señor'), 'male');
});

test('classifies Propietario, Particular, agencies, and unknown handles as neutral', () => {
  assert.equal(getOwnerGender('Propietario'), 'neutral');
  assert.equal(getOwnerGender('Particular'), 'neutral');
  assert.equal(getOwnerGender(''), 'neutral');
  assert.equal(getOwnerGender('ROOMIA'), 'neutral');
  assert.equal(getOwnerGender('White'), 'neutral');
  assert.equal(getOwnerGender('Alex'), 'neutral');
  assert.equal(getOwnerGender('vllmdjr'), 'neutral');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { organization, breadcrumbs, toJsonLd } from './schema.ts';

test('business details come out in schema.org form', () => {
  const org = organization() as any;
  assert.equal(org.telephone, '+31657336623');
  assert.deepEqual(
    [org.address.streetAddress, org.address.postalCode, org.address.addressLocality],
    ['De Bukakkers 20', '7811 KZ', 'Emmen'],
  );
  assert.equal(org.aggregateRating, undefined);
  assert.deepEqual([org.openingHoursSpecification.opens, org.openingHoursSpecification.closes], ['09:00', '17:00']);
  assert.deepEqual(org.founder.map((f: any) => f['@id']), ['https://www.flitsdigital.nl/#joery', 'https://www.flitsdigital.nl/#jordi']);
});

test('breadcrumbs start at home with absolute urls', () => {
  const list = breadcrumbs([{ name: 'Projecten', path: '/projecten' }]) as any;
  assert.deepEqual(list.itemListElement.map((i: any) => [i.position, i.item]), [[1, 'https://www.flitsdigital.nl/'], [2, 'https://www.flitsdigital.nl/projecten']]);
});

test('text can never close the script tag', () => {
  assert.ok(!toJsonLd([{ name: '</script><script>alert(1)' }]).includes('</'));
});

import {expect} from 'chai';
import {QuotaExemptions} from '../../src/server/server/QuotaExemptions';

describe('QuotaExemptions', () => {
  let entries: string;
  let dns: Map<string, ReadonlyArray<string>>;
  let exemptions: QuotaExemptions;

  beforeEach(() => {
    entries = '';
    dns = new Map();
    exemptions = new QuotaExemptions(() => entries, async (host) => {
      const addresses = dns.get(host);
      if (addresses === undefined) {
        throw new Error('ENOTFOUND');
      }
      return addresses;
    });
  });

  afterEach(() => exemptions.stop());

  it('always exempts the server itself', () => {
    expect(exemptions.isExempt('127.0.0.1')).is.true;
    expect(exemptions.isExempt('::1')).is.true;
    expect(exemptions.isExempt('::ffff:127.0.0.1')).is.true;
    expect(exemptions.isExempt('1.2.3.4')).is.false;
  });

  it('exempts listed addresses, also in their IPv6-mapped form', () => {
    entries = ' 1.2.3.4  2001:db8::1 ';
    expect(exemptions.isExempt('1.2.3.4')).is.true;
    expect(exemptions.isExempt('::ffff:1.2.3.4')).is.true;
    expect(exemptions.isExempt('2001:db8::1')).is.true;
    expect(exemptions.isExempt('1.2.3.5')).is.false;
  });

  it('exempts the addresses of host names and follows their changes', async () => {
    entries = 'home.example.org';
    dns.set('home.example.org', ['5.6.7.8']);
    expect(exemptions.isExempt('5.6.7.8')).is.false; // not resolved yet
    await exemptions.refresh();
    expect(exemptions.isExempt('5.6.7.8')).is.true;

    dns.set('home.example.org', ['9.9.9.9']);
    await exemptions.refresh();
    expect(exemptions.isExempt('5.6.7.8')).is.false;
    expect(exemptions.isExempt('9.9.9.9')).is.true;
  });

  it('keeps the other entries when a host name does not resolve', async () => {
    entries = 'gone.example.org 1.2.3.4 home.example.org';
    dns.set('home.example.org', ['5.6.7.8']);
    expect(exemptions.isExempt('1.2.3.4')).is.true;
    await exemptions.refresh();
    expect(exemptions.isExempt('5.6.7.8')).is.true;
  });

  it('applies a changed list at once', () => {
    entries = '1.2.3.4';
    expect(exemptions.isExempt('1.2.3.4')).is.true;
    entries = '';
    expect(exemptions.isExempt('1.2.3.4')).is.false;
  });
});

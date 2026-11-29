import {isIP} from 'net';
import {lookup} from 'dns/promises';

/** Looks up every address of a host name; rejects when the name does not resolve. */
export type HostResolver = (host: string) => Promise<ReadonlyArray<string>>;

// Host names are looked up again this often: a home connection's address changes every day or so
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

// The server itself (a reverse proxy without X-Forwarded-For, scripts on the same machine) is never limited
const LOOPBACK = /^(127\.|::1$)/;

const defaultResolver: HostResolver = async (host) => {
  const addresses = await lookup(host, {all: true});
  return addresses.map((entry) => entry.address);
};

function withoutIpv6Prefix(address: string): string {
  return address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address;
}

/**
 * Addresses that neither the game quota (GAME_QUOTA) nor the minimum time between inputs
 * (MIN_RESPONSE_INTERVAL_MS) applies to: own machines, e.g. the home server behind a DynDNS name.
 *
 * QUOTA_EXEMPT holds IP addresses and host names separated by spaces. A change on the admin page applies
 * at once; host names are resolved in the background and again every few minutes.
 */
export class QuotaExemptions {
  private entries: string | undefined = undefined;
  private literalAddresses: ReadonlySet<string> = new Set();
  private hostNames: ReadonlyArray<string> = [];
  private resolvedAddresses: ReadonlySet<string> = new Set();
  private timer: ReturnType<typeof setInterval> | undefined = undefined;

  constructor(
    private readonly readEntries: () => string = () => process.env.QUOTA_EXEMPT ?? '',
    private readonly resolver: HostResolver = defaultResolver) {
  }

  /** Whether `address` is free of the limits. */
  public isExempt(address: string): boolean {
    this.maybeReloadEntries();
    const plain = withoutIpv6Prefix(address);
    return LOOPBACK.test(plain) || this.literalAddresses.has(plain) || this.resolvedAddresses.has(plain);
  }

  /** Resolves all host names again; a name that fails keeps no addresses until the next round. */
  public async refresh(): Promise<void> {
    const hostNames = this.hostNames;
    const results = await Promise.all(hostNames.map(async (host) => {
      try {
        return await this.resolver(host);
      } catch (error) {
        console.warn(`QUOTA_EXEMPT: cannot resolve ${host}:`, error instanceof Error ? error.message : error);
        return [];
      }
    }));
    // The entries may have changed while waiting: those results belong to the old list
    if (hostNames === this.hostNames) {
      this.resolvedAddresses = new Set(results.flat().map(withoutIpv6Prefix));
    }
  }

  /** Stops the periodic lookups (tests, shutdown). */
  public stop(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private maybeReloadEntries(): void {
    const entries = this.readEntries().trim();
    if (entries === this.entries) {
      return;
    }
    this.entries = entries;
    const tokens = entries.split(/\s+/).filter((token) => token !== '');
    this.literalAddresses = new Set(tokens.filter((token) => isIP(token) !== 0).map(withoutIpv6Prefix));
    this.hostNames = tokens.filter((token) => isIP(token) === 0);
    this.resolvedAddresses = new Set();
    this.stop();
    if (this.hostNames.length > 0) {
      void this.refresh();
      this.timer = setInterval(() => void this.refresh(), REFRESH_INTERVAL_MS);
      // A pending lookup must not keep the process (or a test run) alive
      this.timer.unref?.();
    }
  }
}

let instance: QuotaExemptions | undefined;

/** The server's exemptions, read from QUOTA_EXEMPT. */
export function quotaExemptions(): QuotaExemptions {
  instance ??= new QuotaExemptions();
  return instance;
}

import {AdminGameSummary} from '@/common/admin/AdminGameSummary';

/** Local games still stored the old way (every save with its whole log), in the order of the list. */
export function oldFormatGames(summaries: ReadonlyArray<AdminGameSummary>): Array<AdminGameSummary> {
  return summaries.filter((summary) => summary.storage?.compact === false);
}

/** "0.4 MB", "37 MB", "3.4 GB" in the given locale: one decimal where it still says something. */
export function storageSizeText(bytes: number, locale: string | undefined): string {
  const megabytes = bytes / 1e6;
  if (megabytes >= 1000) {
    return `${(megabytes / 1000).toLocaleString(locale, {maximumFractionDigits: 1})} GB`;
  }
  return `${megabytes.toLocaleString(locale, {maximumFractionDigits: megabytes < 10 ? 1 : 0})} MB`;
}

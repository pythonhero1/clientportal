import { BadRequestException } from '@nestjs/common';

const PROVIDERS: Array<[RegExp, string]> = [
  [/(^|\.)drive\.google\.com$|(^|\.)docs\.google\.com$/, 'Google Drive'],
  [/(^|\.)dropbox\.com$|(^|\.)dropboxusercontent\.com$/, 'Dropbox'],
  [/(^|\.)onedrive\.live\.com$|^1drv\.ms$|(^|\.)sharepoint\.com$/, 'OneDrive'],
  [/(^|\.)icloud\.com$/, 'iCloud'],
  [/(^|\.)wetransfer\.com$|^we\.tl$/, 'WeTransfer'],
  [/(^|\.)box\.com$/, 'Box'],
  [/(^|\.)figma\.com$/, 'Figma'],
  [/(^|\.)mega\.nz$/, 'MEGA'],
  [/(^|\.)notion\.so$|(^|\.)notion\.site$/, 'Notion'],
  [/(^|\.)canva\.com$/, 'Canva'],
];

/** Name of the storage service behind a link, e.g. "Dropbox"; "Link" when unknown. */
export function linkProvider(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return PROVIDERS.find(([re]) => re.test(host))?.[1] || 'Link';
  } catch {
    return 'Link';
  }
}

/** Accepts any https link without embedded credentials; returns it normalised. */
export function assertSafeShareLink(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new BadRequestException('Enter a full link, starting with https://');
  }
  if (url.protocol !== 'https:') throw new BadRequestException('Only secure https:// links can be shared.');
  if (url.username || url.password) throw new BadRequestException('Links must not contain a username or password.');
  if (!url.hostname.includes('.')) throw new BadRequestException('Enter a full link, starting with https://');
  return url.toString();
}

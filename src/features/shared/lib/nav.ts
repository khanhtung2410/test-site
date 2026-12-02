export type NavItem = { href: string; label: string };

/**
 * Mục điều hướng đang được chọn. Giữ nguyên quy tắc của `AppShell`:
 * - khác path thì không bao giờ chọn;
 * - link có query chỉ chọn khi query hiện tại khớp đúng;
 * - link không query bị loại khi đã có link khác cùng path khớp đúng query hiện tại.
 */
export function isActiveHref(
  pathname: string,
  search: string,
  href: string,
  items: readonly NavItem[],
): boolean {
  const [path, query] = href.split('?', 2);
  if (path !== pathname) return false;
  if (query) return search === query;
  const hasExactQueryItem = items.some((item) => {
    const [itemPath, itemQuery] = item.href.split('?', 2);
    return itemPath === pathname && Boolean(itemQuery) && search === itemQuery;
  });
  return !hasExactQueryItem;
}

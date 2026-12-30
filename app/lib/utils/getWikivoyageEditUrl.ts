/**
 * Ссылка на правку страницы-источника Викигида (#42).
 *
 * API карты отдаёт поле source в protocol-relative форме с привязкой к ревизии:
 *   //ru.wikivoyage.org/w/index.php?title=Культурное_наследие_России/Адыгея/Майкоп&oldid=760285
 * Для редактирования нужна текущая версия страницы: oldid удаляется, добавляется action=edit.
 *
 * Принимает и /wiki/-форму (getSource): к ней достаточно добавить ?action=edit -
 * MediaWiki Redirects на index.php?title=...&action=edit сама.
 *
 * Возвращает null, если source пуст или не разбирается как URL - ссылка не рендерится.
 */
export default function getWikivoyageEditUrl(source?: string): string | null {
  const raw = source?.trim();
  if (!raw) return null;

  const normalized = raw.startsWith('//') ? `https:${raw}` : raw;

  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    return null;
  }

  url.searchParams.delete('oldid');
  url.searchParams.set('action', 'edit');
  return url.toString();
}

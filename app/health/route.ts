// Лёгкая живость-ручка для kuma-монитора 235 (#76): без SSR и апстрим-фетчей.
// Проба биллит floor 100 ms вместо SSR главной (~1.2 s). HEAD экспортируем
// явно: Next автоматически достраивает только OPTIONS.
export function GET() {
  return new Response('ok', {
    status: 200,
    headers: { 'content-type': 'text/plain' },
  });
}

export function HEAD() {
  return new Response(null, { status: 200 });
}

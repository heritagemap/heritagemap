import { NextRequest, NextResponse } from 'next/server';

// #65: сканер-трафик (wp-*, *.php, .env, .git) проходил полный рендер и апстрим-фетч
// до 404: ~277ms billed vCPU на каждый junk-запрос (#55). Блок-лист только по явным
// паттернам сканеров: легитимные пути не затронуты.
const JUNK: RegExp[] = [
  /\.php$/i,
  /\/wp-(login|admin|content|includes|signup|json|cron)/i,
  /\/xmlrpc\.php/i,
  /\/\.env/i,
  /\/\.git/i,
  /\/cgi-bin\//i,
  /\/vendor\/phpunit/i,
  /\/etc\/passwd/i,
  /\/(phpmyadmin|pma|mysql|sqlmanager)/i,
];

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (JUNK.some((re) => re.test(path))) {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  // все пути, кроме статики Next: ассеты не должны проходить proxy зря
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

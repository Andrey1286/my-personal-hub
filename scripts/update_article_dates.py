import subprocess
import re
from datetime import datetime
from pathlib import Path
from bs4 import BeautifulSoup

ARTICLES = [
    'articles/masld.html',
    'articles/vitaminy.html',
    'articles/imt.html',
    'articles/macronutri.html', 'articles/psy.html', 'articles/muscles.html', 'articles/gdm-diabet.html',
    'articles/iron.html', 'articles/riski.html', 'articles/GB.html', 'articles/dislipidemia.html',
    'articles/glp.html', 'articles/pitanie.html', 'articles/nutrition-diabetes.html', 'articles/oteki.html',
    'articles/vakcina.html'
]

MONTHS_RU = {
    1: 'января', 2: 'февраля', 3: 'марта', 4: 'апреля',
    5: 'мая', 6: 'июня', 7: 'июля', 8: 'августа',
    9: 'сентября', 10: 'октября', 11: 'ноября', 12: 'декабря'
}

def get_git_dates(filepath):
    try:
        # Дата первого коммита (файл добавлен в репозиторий)
        first = subprocess.check_output(
            ['git', 'log', '--diff-filter=A', '--follow', '--format=%aI', '--', filepath],
            text=True, stderr=subprocess.DEVNULL
        ).strip().split('\n')[0]
        # Дата последнего коммита
        last = subprocess.check_output(
            ['git', 'log', '-1', '--format=%aI', '--', filepath],
            text=True, stderr=subprocess.DEVNULL
        ).strip()
        return first, last
    except subprocess.CalledProcessError:
        return None, None

def format_ru(iso_date):
    if not iso_date:
        return ''
    try:
        dt = datetime.fromisoformat(iso_date.replace('Z', '+00:00'))
        return f"{dt.day} {MONTHS_RU[dt.month]} {dt.year}"
    except (ValueError, KeyError):
        return ''

def update_article(filepath):
    path = Path(filepath)
    if not path.exists():
        print(f'SKIP (not found): {filepath}')
        return

    first_iso, last_iso = get_git_dates(filepath)
    if not first_iso:
        print(f'SKIP (no git history): {filepath}')
        return

    published_ru = format_ru(first_iso)
    modified_ru = format_ru(last_iso)

    html = path.read_text(encoding='utf-8')
    soup = BeautifulSoup(html, 'lxml')

    # --- Видимый блок дат ---
    for old in soup.find_all(class_='article-dates'):
        old.decompose()

    h1 = soup.find('h1')
    if h1:
        date_div = soup.new_tag('div', attrs={'class': 'article-dates'})
        span1 = soup.new_tag('span')
        span1.string = f'Опубликовано: {published_ru}'
        sep = soup.new_tag('span', attrs={'class': 'date-sep'})
        sep.string = '·'
        span2 = soup.new_tag('span')
        span2.string = f'Обновлено: {modified_ru}'
        date_div.append(span1)
        date_div.append(' ')
        date_div.append(sep)
        date_div.append(' ')
        date_div.append(span2)
        h1.insert_after(date_div)

    # --- JSON-LD MedicalWebPage ---
    for script in soup.find_all('script', type='application/ld+json'):
        if 'MedicalWebPage' in (script.string or ''):
            script.decompose()

    title_tag = soup.find('title')
    page_name = title_tag.get_text(strip=True) if title_tag else filepath

    ld = {
        "@context": "https://schema.org",
        "@type": "MedicalWebPage",
        "name": page_name,
        "datePublished": first_iso.split('T')[0],
        "dateModified": last_iso.split('T')[0],
        "lastReviewed": last_iso.split('T')[0],
        "reviewedBy": {
            "@type": "Person",
            "name": "Пыстогов Андрей Сергеевич",
            "jobTitle": "Врач эндокринолог, клинический нутрициолог"
        },
        "author": {
            "@type": "Person",
            "name": "Пыстогов Андрей Сергеевич"
        }
    }

    import json
    ld_script = soup.new_tag('script', attrs={'type': 'application/ld+json'})
    ld_script.string = json.dumps(ld, ensure_ascii=False, indent=2)
    if soup.head:
        soup.head.append(ld_script)

    path.write_text(str(soup), encoding='utf-8')
    print(f'OK: {filepath} | published: {published_ru} | modified: {modified_ru}')

if __name__ == '__main__':
    for article in ARTICLES:
        update_article(article)
